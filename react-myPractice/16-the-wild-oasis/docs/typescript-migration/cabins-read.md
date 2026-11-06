# Step 2 — Cabins 读取链路迁移

完成日期：2026-11-06。范围：Wild Oasis 的 Cabins 读取链路，以及共享查询的 Dashboard 兼容处理。

## 数据流与文件

Supabase JS client → apiCabinReads.ts → cabinSchema.ts → useCabins.ts →
cabinTableModel.ts → CabinTable.tsx / CabinRow.tsx。

| 文件 | 职责 |
| --- | --- |
| src/features/cabins/cabinTypes.ts | Cabins 行读取类型，8 个字段，其中 6 个允许 null |
| src/services/cabinSchema.ts | 将 JS client 返回值作为 unknown 校验，拒绝不完整或类型错误的数据 |
| src/services/apiCabinReads.ts | 查询 cabins 并返回 Promise<Cabin[]> |
| src/services/apiCabins.js | 保留旧 getCabins 导出入口；创建、编辑、删除实现不变 |
| src/features/cabins/useCabins.ts | 保留 ["cabins"] 缓存键及原有返回字段，增加错误状态、刷新状态、refetch |
| src/features/cabins/cabinTableModel.ts | 筛选、白名单排序、空值策略，不修改缓存数组 |
| src/features/cabins/CabinTable.tsx | 加载、失败、重试、空结果、后台刷新失败提示 |
| src/features/cabins/CabinRow.tsx | 类型明确的行展示，显式处理缺失名称、图片、价格、容量及折扣 |
| src/features/cabins/CabinRowActions.jsx | 从原行组件提取的 JS 操作区，保留复制、编辑、删除交互 |
| src/features/cabins/CabinQueryError.tsx | Cabins 与 Dashboard 共用的读取失败提示 |
| src/features/dashboard/DashboardLayout.jsx / Stats.jsx | 防止失败时访问 undefined.length，零间小屋时入住率显示不可用 |

## 类型依据与迁移边界

Cabin 是依据上一阶段真实 Schema 快照人工定义的读取模型，**不是 Supabase 官方生成类型**。
id 映射为 number，created_at 为字符串；name、maxCapacity、regularPrice、discount、
description、image 保留 null，未将这些字段改为数据库 NOT NULL。

共享 Supabase client 仍为 JS。本轮通过运行时校验把不可信响应收窄为 Cabin[]，
而非用类型断言掩盖 JS 边界。校验覆盖字段存在性、可空性、smallint 范围及整数性；
bigint ID 超出 JS 安全整数范围时拒绝读取，避免使用已舍入 ID 触发后续操作。
时间字段仅检查字符串表示，不验证日期格式；URL 字段也未新增内容或协议验证。
这是结构校验，不替代权限、业务规则或完整数据质量审查。

Table、Menus、Modal、表单和写入 Hook 仍为 JS。CabinRowActions 的 JSDoc 标注供 TS 调用方识别
props，但其内部没有开启 checkJs。未用通配声明、any、ts-ignore 或双重断言绕过检查。
因此本阶段不能声称整个 Cabins 模块、共享 UI 或写入链路已完成 TS 迁移。

## 行为决策

- 默认及非法排序参数回退为 name-asc；仅支持界面已有的名称、价格、容量六种排序。
- 名称采用英文自然排序；数字使用数值比较；同值以 ID 升序稳定排序。
- null 排在末尾，不随升降序反转。筛选 all 包含未知折扣；
  no-discount 仅匹配 0，with-discount 仅匹配正数，均不把 null 当成 0。
- 排序操作新数组，保留 React Query 缓存中的原始顺序及行对象。
- 数据库为空与筛选后无匹配项分别显示原有对应空状态。
- 首次加载失败显示错误与重试按钮；后台刷新失败保留列表，提示当前展示的是先前数据。
- Dashboard 在 Cabins 刷新失败时显示错误，避免静默展示可能过期的入住率；
  成功但小屋数量为 0 时，入住率显示 —，避免 NaN / Infinity。
- 行展示保留所有真实字段，不用占位字符串或 0 覆盖缓存；占位仅用于显示。
- 未改变查询缓存键、既有 mutation 的失效规则、全局重试或 staleTime 配置。

## 验证

使用 Vitest 0.34.6、Testing Library React 14.3.1、jsdom 22.1.0，兼容现有 Vite 4 / React 18。
仅新增测试开发依赖；原运行依赖声明和锁定版本保持不变。
测试阻断 fetch，并对 Supabase 边界或查询函数提供模拟响应；没有访问线上业务数据或执行线上写入。
测试文件也纳入 tsc 严格检查。

| 检查 | 结果 |
| --- | --- |
| npm run typecheck | 通过 |
| npm run lint:ts | 通过 |
| 本轮所有修改/新增 JS、TS 和测试文件的 ESLint，max-warnings 0 | 通过 |
| npm test | 4 个测试文件，44 项测试全部通过 |
| npm run build | 通过，1389 个模块；保留原有大体积 chunk 提示 |
| npm run lint | 0 errors、8 warnings，仍因 max-warnings 0 失败 |
| git diff --check | 通过 |
| Chrome 生产预览 | /cabins 正常加载构建并跳转 /login；未完成登录后真实数据验收 |

测试覆盖：

- 真实可空字段、空数组、不完整行、非法字段类型、smallint 越界、非安全整数 ID。
- 六种排序、无效 URL 参数、null 排序、折扣筛选、排序不修改冻结缓存、同值排序。
- 实际 API 函数 → 实际 Query Hook → 实际列表/行组件的加载和成功路径。
- 数据库错误、网络拒绝、Schema 错误的提示与重试恢复；缓存失效后失败保留旧列表。
- 查询 key 兼容、JS 旧导出兼容、切换排序/筛选不重新请求。
- 原 JS 菜单展示、编辑表单预填和取消；未提交任何写入操作。
- Dashboard 使用实际 typed Hook；其他 Dashboard 数据源与图表在测试中隔离，
  验证正常入住率、零小屋、失败重试及后台刷新错误。

全量 Lint 比上一阶段少 1 条警告：提取操作区时移除了原本未使用的 isCreating 解构。
剩余 8 条来自未迁移的历史代码；没有放宽规则。
React Router 在测试中提示 v7 future flags，测试不因此失败；本轮未升级路由库。

## 未完成与后续风险

- 未完成真实登录会话下的 Cabins / Dashboard 浏览器回归，也未验证真实权限策略及线上返回数据。
- 未测试创建、复制、编辑、删除及 Storage 上传的实际写入；后续写入阶段需单独验证。
- apiCabins.js 中上传失败后删除记录的既有补偿逻辑仍保留，编辑时可能删除已有记录；
  必须在写入阶段处理，并使用受控测试数据验证。
- 历史 -v1 / -v2 文件未迁移；本阶段针对当前页面入口。
- 尚未覆盖 Bookings、完整数据库类型生成、RLS 安全审查及 Dashboard 其他查询的错误处理。

本阶段以单独本地 Git 提交交付；不推送远程。后续步骤继续遵循“验证 → 阶段提交 → 汇报证据”。
