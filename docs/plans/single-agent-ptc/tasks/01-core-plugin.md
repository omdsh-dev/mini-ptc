# WP1：单 root PTC 与 help

## 交付

实现 `@oh-my-dsh/mini-ptc` 的 function-plugin：用当前公开 `PtcToolRegistry` 提供唯一 `run_code` root，隐藏完整 PTC SDK，并提供 Zephyr 风格的 program-only `tools.help`。覆盖 R2、R3、R4、R5。

## 执行步骤

1. 先读取安装版 `dsh-tool-registry-ptc`、`dsh-tools`、`dsh-system-prompt` 的实际 public exports；确认 `PtcToolRegistry.register/bindings/mountRoot`、`projectToolSchema`、`renderToolsSdk`、ToolGuidance 和 scope-local prompt API 的签名。若签名与计划不符，暂停实现并先更新计划。
2. 构造官方 root，注册 `help` definition，再 mount root；不创建旧版 `MiniPtcRegistry`，不创建自己的 nested pipeline。强校验 TypeScript language/program format、缺 runtime 和重复 root 的失败回滚。
3. 实现纯 `help` formatter：以 `registry.bindings(exec.agent, exec.toolStep)` 为唯一输入；稳定分组，输出组目录；指定 group 时生成正文、description 和官方 TypeScript declarations。排除 `run_code`/`help`，限制长度，未知组返回目录和提示。
4. 把 `help` 注册为 program-only definition，canonical output 为 `{ text: string }`，并通过 PTC `tools.help(...)` namespace 调用。不得创建裸 lexical wrapper、从静态工具清单补参数，或把 help 查询变成权限激活。
5. 以 scope-local section override/filter 替换完整 `tools:sdk` 和工具 guidance，保留不含工具名的 PTC 语法、失败、取消、policy、approval 和 sandbox 约束。首轮 transport guard 只接受精确的 `inspect(await tools.help({}))` directory request；发现状态仅从 Session 自有成功 dispatch event 推导。
6. 编写最小 success path：真实 Loader/fiber 挂载 → 当前 ToolStep help 目录 → 指定组声明 → harmless nested call → unload/dispose；把所有 fixture 行计入测试比例。

## 完成条件

- 官方 root 的 direct `getAll()` 只有 `run_code`；所有 PTC host definitions 可在同一步 `bindings()` 中取得，help 不新增宿主权限。
- 初始 prompt 抽取没有任何宿主工具名、参数或完整 SDK；scope 外 sibling Agent 的 prompt 不被过滤。
- `inspect(await tools.help({}))` 与 `inspect(await tools.help({ group }))` 的输出可由当前 definition/schema 重建，且显示的工具在同一程序中可按声明调用。
- 首轮 guard、未知组、跨 ToolStep、直接调用、缺 runtime、重复 root、取消和 dispose 均有可复查结果；未验证项明确记录。
