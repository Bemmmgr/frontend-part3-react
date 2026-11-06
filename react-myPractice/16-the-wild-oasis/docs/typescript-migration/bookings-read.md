# Step 3 — Bookings 列表与详情读取链路

完成日期：2026-11-06。范围仅限 Wild Oasis；本阶段单独提交，不推送远程。

## 迁移前的调用关系与兼容性分析

| 入口 / 调用方 | 数据契约与风险 | 本轮处理 |
| --- | --- | --- |
| BookingTable → useBookings → getBookings | 精简字段、cabins(name)、guests(fullName,email)，另有 exact count；URL 参数直接进入查询 | 单独列表类型、响应校验、筛选/排序白名单、页码规范化、错误恢复 |
| BookingDetail → useBooking → getBooking | 完整 booking 和关联行；原组件假设状态、日期、关联对象非空 | 完整详情类型、可空显示、无效 ID 与缺失/失败状态 |
| CheckinBooking → useBooking + BookingDataBox | 与详情共享完整模型，同时把金额、晚数和人数用于写入命令 | 保留 JS 调用与 payload；读取失败和不完整付款数据阻止提交 |
| Dashboard useRecentBookings | created_at、totalPrice、extrasPrice 投影 | 保留独立接口及返回结构，未套用列表/详情模型 |
| Dashboard useRecentStays | booking 行与 guests(fullName) 投影 | 保留原接口，不声称已经迁移 |
| TodayActivity | booking 行与 guests(fullName,nationality,countryFlag) 投影 | 保留原接口，不声称已经迁移 |
| useCheckin / useCheckout / useDeleteBooking | 更新/删除及缓存失效契约 | Hook 和服务写入函数保持原样；UI 操作区仍为 JS |

Schema 证据来自 schema.snapshot.json：bookings 的 13 个非 id / created_at 字段都允许 null；
status 为 text，没有枚举或 CHECK 约束；cabinId / guestId 允许 null。
关联对象也可能因空外键或可见性限制返回 null，不能直接解构其属性。
guest 的实际字段是 nationality，旧详情界面使用的 country 不存在，已修正国旗替代文本。

## 类型与文件边界

bookingTypes.ts 定义 BookingRowData、Guest、BookingListItem、BookingDetailData、
BookingListQuery 和 BookingListResult。这些是依据 Schema 人工定义的读取模型，不是官方生成的
database.types.ts，也不是表单、更新命令或 Dashboard 的数据类型。

运行链路：

1. apiBookingReads.ts 执行列表/详情查询。
2. bookingSchema.ts 从 unknown 验证响应，再构造对应读取模型。
3. useBookings.ts / useBooking.ts 提供有类型的 React Query 数据。
4. BookingTable.tsx、BookingRow.tsx、BookingDetail.tsx、BookingDataBox.tsx 展示数据。
5. bookingDisplay.ts / BookingStatus.tsx 处理日期、金额和未知状态。
6. Pagination.tsx 接收 Hook 已规范化的 currentPage，避免再次从 URL 读取 NaN 或越界值。

详情关联 Cabin 复用上一阶段 isCabin 校验；列表只验证实际 select 的字段。
保留 nullable text、boolean、金额；不将 null 变成空字符串、false 或 0。
smallint 校验整数及范围，real 校验有限数值，bigint 在 JS 安全整数范围内读取。
日期字段的读取契约仍为字符串；无法解析的日期由显示层给出占位，不触发 format 异常。
未新增日期时区转换，timestamp without time zone 继续按本地日期解释。

原 apiBookings.js 重新导出 getBookings / getBooking，现有 JS import 路径继续有效。
BookingRowActions.jsx / BookingDetailActions.jsx 保留 JS 操作；JSDoc 标注 props，
不声称其内部已受严格 TS 检查。共享 Table、Menus、Modal 等仍为 JS。
此次没有新增依赖，没有 any、ts-ignore、通配声明或双重断言。

## 行为决策

- status 读取类型保留 string | null；只有已知状态参与筛选和入住/退房操作显示。
  未知状态仍可展示，空状态显示 Unknown status。
- 列表仅支持 startDate / totalPrice 的升降序，缺省和非法值回退 startDate-desc。
  同值按 id 升序排序，null 放在末尾，降低分页顺序不稳定的风险。
- 页码只接受可安全计算 range 的正整数；非法页码回退 1。
  无效参数在 URL 中规范化，并保留其他参数，保证控件、缓存键和请求一致。
- 详情 ID 只接受安全正整数及其十进制字符串；无效 ID 不发送数据库请求。
- 详情使用 maybeSingle；零行显示“未找到或不可访问”，避免把权限不可见误断言为不存在。
  网络、数据库或 Schema 错误显示可重试的读取失败。
- 返回 exact count 后，越界页码回退最后一页；零条结果回退第一页。
  若服务器返回 PGRST103 / 416，使用同一筛选条件重新读取 count，然后恢复有效页码。
  其他错误不伪装为空数组；count 缺失或类型错误也不默认为零。
- 预取从渲染过程移到 effect，仅在成功加载后预取范围内的相邻页。
  预取使用 30 秒 staleTime 避免重复预取；当前页沿用应用默认刷新行为。
- 有效列表键仍为 ["bookings", filter, sortBy, page]，详情键仍为 ["booking", bookingId]。
  页面恢复可能先显示相邻页缓存计数，再由后台请求更新。
- 列表后台刷新失败保留旧数据并提示；隐藏写入入口，已打开的删除确认框也关闭。
  详情/入住页面刷新失败则显示错误，不保留可执行的旧操作。
- 空关联、缺失金额/布尔值均使用显示占位；占位不写回数据。

## 入住调用方的必要保护

CheckinBooking 保持 JS。读取失败时先显示错误，不解构 undefined。
只有 unconfirmed 且存在关联对象、金额、正人数/晚数、明确早餐及付款状态时才显示提交入口。
需要计算早餐时必须取得有效早餐单价，不能把未加载的设置当作 0。
切换 booking 时重置早餐选择。正常数据的既有命令格式保持：

- 不加早餐：{ bookingId, breakfast: {} }
- 加早餐：{ bookingId, breakfast: { hasBreakfast: true, extrasPrice, totalPrice } }

这只是读取结果进入既有操作前的 UI 保护，不替代服务端权限、并发校验、事务或幂等性。
更新与删除函数及其 mutation Hook 均未更改。

## 验证结果

| 检查 | 结果 |
| --- | --- |
| npm run typecheck | 通过，包含 TS 测试文件 |
| npm run lint:ts | 通过 |
| 本轮修改/新增源码及测试的 ESLint，max-warnings 0 | 通过 |
| npm test | 9 个测试文件，126 项通过；新增 82 项，上一阶段 44 项继续通过 |
| npm run build | 通过，1398 个模块；原有 chunk 体积提示仍在 |
| npm run lint | 0 errors、5 warnings，仍因 max-warnings 0 失败 |
| git diff --check | 通过 |
| 与上一提交的文本对比 | Dashboard/activity 服务、写入函数、三个 mutation Hook、package.json 与锁文件均未变化 |

测试覆盖响应结构、空值/空关联、未知状态、错误计数、非法参数、查询 range/order/filter、
416 计数恢复、详情 ID 和零行、列表加载/分页/筛选/预取、总数缩减后的页码恢复、
错误重试、缓存刷新失败、旧确认框关闭、列表到详情导航、缓存键、国旗字段，
以及 JS 入住/退房/删除调用的参数兼容。

测试对 Supabase 边界或读取函数提供模拟响应，操作 Hook 使用替身；
没有执行真实入住、退房、删除或修改线上数据。服务层测试与 UI 集成测试分层验证，
不代表真实 Supabase、RLS、真实浏览器或全栈端到端验收。
本轮未进行真实登录后的浏览器回归，上一阶段登录验收限制仍待解决。

全量 Lint 从 8 条降为 5 条：迁移去除了 BookingRow 中两个未使用字段，Pagination 使用了
已有 P 样式组件。剩余警告来自 DarkModeContext、UserAvatar、CabinTable-v1、SalesChart、
ProtectedRoute；未放宽规则。测试中的 React Router v7 future flag 提示仍存在。

## 后续边界

Dashboard 与今日活动的查询、数据汇总及可空值处理仍需独立审查；本轮仅验证其现有服务契约。
写入链路没有迁移为 TS，仍需单独设计命令类型并验证真实权限、失败处理和数据一致性。
Menus.Button 原有 disabled 转发问题仍未在本轮全局重构；重复操作控制需在写入阶段处理。
分页是 offset 分页；稳定排序不能消除并发增删造成的跨页移动，计数与数据也不是事务快照。
全数据库生成类型、RLS 策略审查、完整运行环境回归均未完成。

参考：[Supabase maybeSingle](https://supabase.com/docs/reference/javascript/maybesingle)、
[PostgREST 错误码](https://docs.postgrest.org/en/stable/references/errors.html)。
