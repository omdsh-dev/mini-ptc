# 接口、配置和行为契约

## Package 与 preset

- package：`@oh-my-dsh/mini-ptc`；Cordis id 与 preset id：`mini-ptc`；bundle row：`preset-mini-ptc`；版本从旧版 `0.4.0` 进入计划中的 breaking `0.5.0`。
- 保留 BSD-3-Clause、`manifestVersion: 1`、host-only 约束；`private` 不设置，不导出 `./invariant`，不依赖 `invariants`。
- preset 的显示名称为 `Mini PTC`，当前声明 order 为 `6`；`standard` 仍默认，shipped `ptc` 不被 override。兼容 profile 的实际 roster order 仍待验证。

## Plugin 与 PTC root

- 公开 exports 为 `name`、`inject`、`Config`、`apply`；required services 至少为 `tools`、`systemPrompt`、`ptcRuntime`，版本与当前 DSH 0.3.0-rc.1 peers 对齐。
- `apply` 使用官方 `PtcToolRegistry`，entry 名为当前 PTC 的 `run_code`，`host: 'bound'`；注册 help 后调用官方 `mountRoot()`。不实现自己的 `ToolRegistry`、`ToolExecutionPipeline`、parent token、host inheritance、approval 或 result renderer。
- runtime 必须是 TypeScript，program format 只接受当前官方 PTC 支持的 `function-body`/`scoped-repl`（若实际 Host 增加格式，先更新计划和提示词契约）。timeout、sandbox 和 runtime state 归 Host，不复制到 Mini config。

## help program binding

| 项 | 契约 |
| --- | --- |
| 名称 | definition 名为 `help`；仅在 PTC 程序的 `tools.help(...)` binding 中存在，不是 model-direct tool。 |
| 参数 | `{ group?: string }`；`tools.help({})` 返回组目录；`tools.help({ group })` 返回该组正文和声明。空对象等同省略。 |
| 返回 | `{ text: string }`；render 为纯文本。PTC discards completion values，因此程序必须 `inspect(await tools.help(...))` 显示 host-rendered text；不存在 top-level `help()` prelude。 |
| 组目录 | 每行 `group — title：guideline`；只列当前 snapshot 中非空的组，不列成员名和完整 schema。 |
| 组详情 | 先给组用途/何时使用/常见流程，再给当前组成员的 description，最后给官方 renderer 生成的 parameters/output TypeScript 声明。 |
| schema 来源 | `projectToolSchema(definition, ...)`、definition output schema 和官方 `renderToolsSdk`/`jsonSchemaToTs`；不手写工具参数，不从静态清单猜 schema。 |
| authority | 每次由 `registry.bindings(exec.agent, exec.toolStep)` 读取；排除 `run_code` 与 `help` 自身。未知组返回当前组目录和明确提示，不返回全局未绑定工具。 |
| side effects | 纯读取；不执行 nested call，不触发 approval，不改变 restriction/allowlist，不写 session/prompt memory。 |
| 上限 | 目录和详情都设置可解释的字符上限；截断必须返回明确标记，不能静默丢掉参数/输出声明。 |

## Group classifier

默认 group 只用于帮助阅读，不改变工具权限。至少覆盖 `fs`、`shell`、`web-access`、`ask`、`plan`、`swarm`、`skill`、`document`、`delivery`、`mcp:<server>` 和 `other`；实际成员由当前 definition name/guidance 动态求交集。组正文不得声称不存在的成员，示例优先使用本次返回的声明。

## Model-facing prompt invariant

Mini 初始 system prompt 必须包含：只有 `run_code` 可直接调用、程序语法、首轮 `inspect(await tools.help({}))` 及后续 `inspect(await tools.help({ group }))` 的调用方式、工具失败/取消的通用行为。它不得包含：任何宿主工具名、任何宿主 parameters/output schema、`tools:sdk` 全量声明、具体 `tool:*`/`mcp:*` guidance。首轮 guard 只接受精确的 ungrouped inspect discovery program；错误说明不能列宿主工具名。

## Step pinning 与权限

- `help`、声明和 nested call 都读取同一个 ToolStep；该 step 开始后新增/撤回的 provider 工具不改变已捕获 snapshot。
- help 展示某工具不扩大当前 step 的权限；若 definition 受 restriction/allow/deny/approval 影响，它必须从同一 effective binding projection 得到。下一轮变化由 Host 的新 ToolStep 决定。
- 直接调用任何宿主工具都以官方 `UNKNOWN_TOOL`/对应 policy error 失败；程序内调用仍经过官方 PTC pipeline。隐藏名称、help 输出和 prompt 过滤都不是 OS sandbox 或权限边界。

## Cleanup 与 failure

- 缺 runtime、错误 language/format、重复 root、prompt scope 冲突或任一激活失败必须回滚全部 registration。
- dispose 后不再有 root、help、Mini prompt section 或进行中的 Mini-owned work；官方 registry/runtime 的清理结果必须被真实 profile 观察到。
