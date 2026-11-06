# Wild Oasis — TypeScript 技术复盘卡

日期：2026-11-06。依据实际代码与阶段验证，适用于选择性迁移复盘。
工程与材料已完成；本人是否能脱离材料回答追问，尚未通过模拟面试验证。
使用时先打开对应代码走一遍，再复述答案，不要把本页当成背诵稿。

## 卡 1：为什么采用渐进式迁移？

- L1 功能：在已有 React 应用中增加类型保障，同时让未迁移页面继续运行。
- L2 实现：[tsconfig](../../tsconfig.json)、[脚本](../../package.json)、[ESLint](../../.eslintrc.cjs)。
  allowJs=true、checkJs=false、strict=true；tsc 不输出文件，Vite 负责打包。
- L3 原理：Vite 能转译 TS，不代表完成类型检查；类型在运行时会被擦除。
  allowJs 允许混合模块，strict 对 TS 开启严格检查，checkJs=false 保留未检查的 JS 边界。
- L4 决策：按查询/表单数据流迁移，不按目录批量改扩展名；不同时升级 React、Vite。
- L5 边界：JS 内部、第三方声明内部（skipLibCheck）与运行时数据不因此全部安全。
- L6 扩展：只有新任务确实经过某个 JS 边界时，再补类型或迁移它；不追求全仓 TS 比例。

追问：为什么 tsc 和 build 都要运行？能否只使用 allowJs？
答：构建负责生成可执行资源，tsc 负责跨文件静态分析。allowJs 只是混用入口，
必须配合真实数据类型、严格检查和验证链路，才能提供有意义的保障。

English: “I migrated selected vertical flows while keeping the rest of the application in JavaScript.
Vite handles transpilation, and a separate TypeScript check runs before production builds.
This reduced the migration surface without pretending that every JavaScript boundary was type-safe.”

## 卡 2：数据库类型、null 与运行时验证

- L1 功能：避免数据库空值或错误响应直接造成页面崩溃。
- L2 实现：[Schema 快照](./schema.snapshot.json)、[Cabin 模型](../../src/features/cabins/cabinTypes.ts)、
  [Cabin 校验](../../src/services/cabinSchema.ts)、[Booking 校验](../../src/services/bookingSchema.ts)。
- L3 原理：string | null 迫使使用方收窄；unknown 表示尚未验证的数据，
  通过字段和类型检查才能获得具体模型。声明返回类型本身不验证 JSON。
- L4 决策：依据真实 Schema 人工映射，API 边界做结构校验；
  不把 nullable 改成非空，不靠 as 或非空断言掩盖问题。
- L5 边界：这些不是 Supabase 官方生成类型，也不是完整业务规则或 RLS 验证。
  bigint 超出 JS 安全整数范围会被拒绝，不能声称支持任意 PostgreSQL bigint。
- L6 扩展：以后可接入官方类型生成与 Schema 漂移检查；仍需保留外部数据运行时验证。

追问：如果有生成的 Database 类型，还需要 parser 吗？
答：生成类型描述预期结构，不会执行运行时校验，也不能排除错误部署、响应异常或不受类型保护的调用方。
是否逐字段验证要结合边界成本；本项目对关键读取契约进行了验证。

English: “I preserved database nullability instead of making the UI types artificially non-null.
At the untyped client boundary, I validate the response before it enters the query cache.
The types describe the contract; the runtime checks verify that an actual response satisfies it.”

## 卡 3：为什么列表与详情分开建模？

- L1 功能：正确表达不同查询实际拿到的数据，避免列表被误认为完整实体。
- L2 实现：[bookingTypes](../../src/features/bookings/bookingTypes.ts)、
  [读取 API](../../src/services/apiBookingReads.ts)、[详情展示](../../src/features/bookings/BookingDataBox.tsx)。
- L3 原理：投影类型只包含 select 返回的字段；nullable 外键或不可见关联可能返回 null。
  数据库 status 是 text，因此读取类型为 string | null，而非虚构的数据库枚举。
- L4 决策：BookingListItem 包含摘要关联，BookingDetailData 包含完整关联；
  已知状态联合类型只用于允许的筛选，不限制真实读取值。
- L5 边界：Dashboard 与今日活动有另外的投影，本轮未强行套用这两个类型。
- L6 扩展：未来可按用途增加独立 projection，或从 typed Supabase select 推导，再验证实际响应。

追问：为什么不把所有属性设为可选，统一用 Booking？
答：那会模糊“未查询该字段”和“查询到了 null”的差别，使用方也难以知道能依赖什么。
独立投影使缺字段成为明确的契约，而不是到处可选链。

English: “A list result is a projection, not a complete booking entity.
I separated list and detail models, including their related records.
I also distinguish a field that was never selected from a selected field whose value is null.”

## 卡 4：表单值为什么不能直接作为数据库写入类型？

- L1 功能：安全地创建、编辑、复制小屋，保留用户输入并准确表达图片意图。
- L2 实现：[CreateCabinForm](../../src/features/cabins/CreateCabinForm.tsx)、
  [cabinWriteModel](../../src/features/cabins/cabinWriteModel.ts)。
- L3 原理：DOM 数字输入需要转换，valueAsNumber 仍可能得到 NaN；
  文件输入给出 FileList，已保存图片是 URL。读取行的 null 不等于有效写入参数。
- L4 决策：用 CabinFormValues、CabinWriteInput、Cabin 分别表达表单、命令和读取结果。
  图片使用 kind=existing/upload 的判别联合，转换函数显式处理旧图与新文件。
- L5 边界：前端表单与 API 校验不是服务端安全控制；旧 nullable 数据可能需要补齐后才能保存。
- L6 扩展：若业务需要允许部分更新，应设计独立 patch 命令，而不是把完整写入类型全部改为 Partial。

追问：为什么不用 string | File？为什么 number 还要验证？
答：判别字段让分支意图明确，后续添加图片操作也更容易。number 包含 NaN、Infinity 和小数，
而数据库 smallint 与业务容量/价格有更窄的取值范围。

English: “I separated form values from write commands and database rows.
An image is either an existing reference or a new upload, expressed as a discriminated union.
Numeric conversion is explicit, and validation still rejects NaN, fractions and out-of-range values.”

## 卡 5：React Query 的类型与缓存契约

- L1 功能：让列表、详情、Dashboard 及 mutations 在迁移后继续共享正确缓存。
- L2 实现：[useCabins](../../src/features/cabins/useCabins.ts)、
  [useBookings](../../src/features/bookings/useBookings.ts)、[useBooking](../../src/features/bookings/useBooking.ts)、
  [Cabins 排序](../../src/features/cabins/cabinTableModel.ts)。
- L3 原理：queryFn 返回类型决定数据形状，加载/失败时 data 可能 undefined；
  query key 表达查询身份，必须包含筛选、排序和页码。
- L4 决策：保留既有缓存键和 JS 导出路径；Cabins 筛选生成新数组再排序；
  Bookings 相邻页预取放在 effect，不在渲染中触发请求。
- L5 边界：类型不保证缓存新鲜；后台请求失败时仍可能保留旧数据。
  offset 分页即使增加 ID 排序，也不能完全避免并发增删造成的跨页移动。
- L6 扩展：根据真实数据量再考虑 cursor pagination、失效范围和更细的状态策略。

追问：为什么不能直接 cabins.sort()？invalidateQueries 等于更新服务器吗？
答：sort 会原地修改共享数组。invalidateQueries 让匹配缓存失效并按策略重新获取，
不执行服务器写入，也不保证所有读取立即一致。

English: “I kept query keys stable so existing consumers and mutations remained compatible.
Client-side sorting works on a new array instead of mutating cached data.
The UI also distinguishes initial failures from failed background refreshes with cached results.”

## 卡 6：TypeScript 如何帮助处理失败，但不能提供事务？

- L1 功能：修复编辑小屋时图片上传失败可能删除整条记录的风险。
- L2 实现：[apiCabinWrites](../../src/services/apiCabinWrites.ts)、
  [失败测试](../../src/services/apiCabinWrites.test.ts)。
- L3 原理：数据库和 Storage 是两个独立操作。网络失败不等于服务器未提交，
  一个 Promise 被拒绝不能证明远端没有副作用。
- L4 决策：上传成功后才写数据库；失败时不自动删除记录或图片。
  已上传对象路径进入错误信息对象，界面提示刷新确认，缓存随错误失效。
- L5 边界：可能留下孤立图片；没有跨服务原子事务、自动清理和幂等创建。
  复制可能共享旧图，删除旧图也可能破坏另一条记录。
- L6 扩展：可用服务端操作状态、幂等键、引用检查及后台清理逐步提高可靠性；
  这些是后续设计，不是当前已实现能力。

追问：为什么不在数据库请求失败时直接删掉刚上传的图片？
答：可能数据库已提交，只是响应丢失。删除图片会让成功记录引用失效资源。
本轮选择优先保留数据，承认并记录存储清理成本，而不是伪造事务保障。

English: “The original compensation could delete an existing cabin after an upload failure.
I changed the ordering and removed destructive compensation.
This is not an atomic transaction: an uncertain response can still leave an orphaned image,
so I document that limitation rather than claim exactly-once behavior.”

## 卡 7：如何控制共享组件的迁移范围？

- L1 功能：完成业务流的类型约束，同时避免改造扩散到所有页面。
- L2 实现：[FormRow](../../src/ui/FormRow.tsx)、[Menus](../../src/ui/Menus.jsx)、
  [CabinRowActions](../../src/features/cabins/CabinRowActions.jsx)。
- L3 原理：ReactNode 表示可渲染内容，不保证有 props；isValidElement 可用于收窄单个元素。
  TS 调用 JS 时可以利用推导或 JSDoc，但不等于 JS 内部已被严格检查。
- L4 决策：FormRow 迁移为 TSX；菜单仅补 disabled 转发；Modal、操作壳与其他页面保持原实现。
- L5 边界：目前有受控的 JS 边界，不能宣称完全端到端静态类型安全。
- L6 扩展：只有某共享组件成为多处真实问题的来源，才安排独立迁移和调用方回归。

追问：为什么不为所有 JS 组件写声明文件？
答：未检查实现的声明可能只是给编译器一份承诺，不能证明实现符合承诺。
优先使用可验证实现与小范围改造，避免用宽泛声明遮住错误。

English: “I treated shared components as explicit migration boundaries.
Only the form row needed a small TSX conversion; the menu needed disabled forwarding.
The remaining JavaScript shells are documented limitations, not hidden behind blanket declarations.”

## 卡 8：如何证明迁移没有只停留在改扩展名？

- L1 功能：提供可复查的工程证据，同时明确验证没有覆盖的范围。
- L2 实现：[阶段验收](./phase-1-closeout.md)、各模块 *.test.ts/tsx、阶段 Git 提交。
- L3 原理：类型检查验证静态契约；单元测试验证边界逻辑；组件测试验证交互；
  真实浏览器检查打包、登录会话、后端响应和页面组合。
- L4 决策：累计 152 项隔离测试；检查构建和修改文件 Lint；
  生产预览连接真实 Supabase，验证核心页面、查询与表单拦截。
- L5 边界：未提供覆盖率百分比；测试数量不是充分性的证明。
  浏览器没有提交真实成功写入、删除或入住/退房；RLS 并未全面审计。
- L6 扩展：后续用受控测试项目补真实写入、权限拒绝、网络异常和并发场景，不在现有数据上冒进测试。

追问：152 项都通过，可以说生产就绪吗？
答：不能。它们支持本次迁移的具体行为主张，不能证明所有模块、权限和并发场景。
面试时必须说出模拟边界、真实验收范围与已知缺口。

English: “I used static checks, targeted tests and authenticated browser regression as separate evidence layers.
The current suite has 152 passing tests, but I do not present that as full production coverage.
Successful live writes, permission policies and concurrency still need a controlled environment.”

## 口述与能力主张

30 秒英文版本：

“I incrementally introduced TypeScript into an existing React hotel-management application.
I focused on cabin reads and writes, plus booking lists and details.
The main work was modeling nullable database results, separating form values from write commands,
and preserving query-cache contracts. I also fixed a destructive image-upload failure path.
I validated the migration with targeted tests and authenticated browser checks, while keeping unrelated modules in JavaScript.”

2 分钟展开顺序：迁移目标与范围 → 一个真实空值/投影例子 → 表单和图片命令 →
缓存兼容与错误状态 → 上传失败取舍 → 测试、真实回归及限制。

可用作品集描述：
“在现有 React 项目中完成关键业务链路的渐进式 TypeScript 迁移，
结合真实 Schema 建模、运行时校验、表单命令分离及 React Query 缓存兼容验证。”

避免的主张：全项目 TS、官方生成数据库类型、所有写入均已真实 E2E 验证、
数据库/Storage 原子事务、完整 RLS 安全保障、已独立掌握全部面试追问。

自测：能否不看答案指出 3 个具体文件，讲清一次读取与一次写入的数据流，
并解释 null、unknown、联合类型、缓存失效和不确定提交？完成后再进入模拟问答评分。
