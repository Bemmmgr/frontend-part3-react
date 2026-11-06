# Step 1 — JS/TS 共存工具链

当前专项状态：Phase 1 已结束，最终范围与验证以 [收尾记录](./phase-1-closeout.md) 为准。
下文保留工具链步骤当时的验证记录。

验证日期：2026-11-06。范围仅限本 Wild Oasis 应用。

## 当前状态

本步骤完成迁移基础设施，尚未迁移 Cabins、Bookings 等业务代码，也未创建或接入 database.types.ts。
schema.snapshot.json 是数据库结构证据，不是 Supabase 官方生成的类型文件。

## 配置选择

| 配置 | 目的与边界 |
| --- | --- |
| allowJs: true / checkJs: false | JS/JSX 与 TS/TSX 共存；暂不对所有旧 JS 启用类型诊断，跨 JS 边界仍需逐步补齐类型 |
| strict: true | 对 TS 开启严格空值、隐式 any 等检查 |
| noEmit: true | tsc 仅检查；Vite 负责输出应用 |
| moduleResolution: Bundler / module: ESNext | 支持 Vite 的模块解析和现有无扩展名导入 |
| isolatedModules / verbatimModuleSyntax | 兼容逐文件转译；类型导入使用 import type |
| jsx: react-jsx | 使用 React JSX 转换 |
| skipLibCheck: true | 跳过第三方声明文件内部检查；不关闭本项目 TS 业务代码检查 |
| include: src | 检查本应用源码；不把父目录其他学习项目纳入 |

src/vite-env.d.ts 提供 Vite 客户端与资源导入声明，没有添加通配 any 声明。

开发工具固定为 TypeScript 5.9.3、@typescript-eslint/parser 和 eslint-plugin 8.46.4。
该版本组合支持现有 ESLint 8.57.1。运行依赖声明、锁定版本与 integrity 均与修改前一致。

实际生效的 ESLint 配置是 .eslintrc.cjs；TS 规则使用 overrides，仅应用于 TS/TSX。
删除了被覆盖的 .eslintrc.json 及其 eslint-config-react-app 依赖。
旧依赖带入的 typescript-eslint 5 与新工具冲突，先正常卸载，再安装新工具；未使用 force 或 legacy-peer-deps。
锁文件较大的删减主要来自这棵旧开发依赖树，条目数从 584 变为 415。

## 日常命令

在本应用目录运行：

- npm run dev：启动开发服务。Vite 转译不等于类型检查。
- npm run typecheck：独立类型检查。
- npm run typecheck -- --watch：开发时持续类型检查。
- npm run lint:ts：检查新增 TS/TSX；不能替代全量 Lint。
- npm run lint：全量 JS/JSX/TS/TSX 检查，继续保留零警告标准。
- npm run build：先运行类型检查，通过后再打包。

## 验证记录

| 验证 | 结果 |
| --- | --- |
| 修改前构建 | 通过，1384 个模块 |
| 修改前全量 Lint | 失败：0 个 error、9 个 warning，超过 max-warnings 0 |
| 修改后 typecheck / lint:ts | 通过；当前正式源码尚无业务 TS，不能据此声称业务类型已验证 |
| 修改后生产构建 | 通过，1384 个模块；保留旧 Lint 警告及大于 500 kB 的 chunk 提示 |
| 修改后全量 Lint | 仍为原有 9 个 warning，无新增 |
| 临时混合模块验证 | JS 引用 TSX、TSX 引用现有 JS 常量、React props 和 import type 均通过 tsc、Lint 与 Vite 内存打包 |
| 临时负向验证 | null 赋给 string 报 TS2322；隐式 any 报 TS7006；npm run build 在 Vite 打包前失败 |
| 临时 TS Lint 验证 | 显式 any 被 no-explicit-any 拒绝 |
| 依赖完整性 | npm ls --depth=0 通过；运行依赖锁定版本与 integrity 未变化 |

临时验证文件已清除，未添加测试框架或更改业务入口。
尚未执行登录后页面、Supabase 查询和业务写入的浏览器回归；本步骤验证的是工具链兼容性，不是完整业务正确性。

原有 9 条警告涉及 DarkModeContext、UserAvatar、BookingRow（2 条）、CabinRow、
CabinTable-v1、SalesChart、Pagination 和 ProtectedRoute。未关闭规则或提高警告阈值。

## 下一步

后续按步骤创建本地 Git 提交：每个阶段完成相关验证后，仅暂存该阶段文件，
记录提交哈希、验证结果和遗留问题。已知检查失败必须如实说明；不混入其他项目改动。
推送远程仓库另行按用户指令执行。

基于真实 schema 定义保留 null 的数据类型，首先迁移 Cabins 读取链路：
查询结果 → React Query Hook → 列表显示及排序/筛选。
迁移前明确字段为空、查询失败和排序参数无效时的行为，并验证 Dashboard 等现有 JS 调用方。
创建/编辑和图片上传链路另行推进；既有上传失败删除记录的问题须在写入回归前处理。

参考：[TypeScript allowJs](https://www.typescriptlang.org/tsconfig/allowJs.html)、
[Vite 4 TypeScript 支持](https://v4.vitejs.dev/guide/features.html#typescript)、
[typescript-eslint 兼容范围](https://typescript-eslint.io/users/dependency-versions/)。

后续阶段：[Step 2 — Cabins 读取链路迁移](./cabins-read.md)，包含实现范围、行为决策、验证结果与未完成项。

[Step 3 — Bookings 列表与详情读取链路](./bookings-read.md)：区分列表/详情投影，验证 Dashboard 与入住调用方兼容性。

[Step 4 — Cabins 写入](./cabins-write.md)；
[TypeScript 复盘卡](./typescript-review-cards.md)；
[Phase 1 收尾](./phase-1-closeout.md)。
