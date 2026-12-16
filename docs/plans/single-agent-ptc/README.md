# Mini PTC 预设计划

> 状态：已获用户批准，实施与验收进行中。本目录记录设计、实施顺序和验收；本次不修改真实用户 profile，不提交、发布或推送。

## 目标

把本插件仓库实现为一个可选的 `Mini PTC` Agent Preset。设计同时继承旧版 Mini PTC 的单入口、隐藏工具、运行时发现和按步骤绑定模型，以及 Zephyr 的分组目录、按组用法和 TypeScript 声明；执行仍使用当前 DSH 的官方 PTC root 和 runtime，不复制旧版的 PTC 执行协议。

Mini PTC 预设中的宿主工具集合应与同版本 Web shipped `ptc` 预设相同。差异只有模型面：PTC 的全部工具继续作为当前 ToolStep 的程序绑定，但模型初始 system prompt 不得到这些工具名、参数或完整 SDK；模型只直接看到 `run_code`。首轮 help 使用 `inspect(await tools.help({}))`；随后使用 `inspect(await tools.help({ group }))` 获取该组用途、参数和输出声明。显式 inspect 是必需的：官方 PTC 丢弃程序 completion value，只将 inspect 输出呈现给模型。目标 Host 精确为 0.3.0-rc.1；本机 Web 基线为 0.3.0-rc.2，因此使用隔离 rc1 profile 做有效配置及 Agent 对照。

## 需求追踪

| ID | 必须交付 | 验收证据 |
| --- | --- | --- |
| R1 | 创建 `mini-ptc` 预设；同一平台、同一 Web 版本下，宿主工具绑定集合与 shipped `ptc` 完全相同。 | effective ToolStep 绑定集合逐名比较，平台 Shell 条件也相同。 |
| R2 | 模型不知道有哪些宿主工具：初始 prompt 不出现工具名、工具参数、生成 SDK、`tool:*`/`mcp:*` 指导段。 | 真实 Agent 首个步骤的 prompt 抽取和工具名扫描；只保留 `run_code`、PTC 语法和 help 使用说明。 |
| R3 | 模型通过 `inspect(await tools.help(...))` 程序内调用发现工具。无参数对象返回分组及每组一句使用判据；指定组返回组用法正文、工具描述、参数 TypeScript 声明和输出 TypeScript 声明。 | 真实 `run_code → inspect(await tools.help({})) → inspect(await tools.help({ group }))` 链路；返回内容与当前步骤绑定同源。 |
| R4 | `help` 仿照 Zephyr `describe_tool()`，但不改变权限。可见目录、声明和实际 nested call 都使用同一个 Agent/ToolStep 快照。 | 受限工具、未知组、跨步骤调用、直接调用和取消/卸载检查。 |
| R5 | 复用官方 PTC 的 root、runtime、nested pipeline、policy、approval、guard、host、结果和取消语义；每个 Agent scope 只有一个 root。 | Loader/真实 profile 的成功、失败、重复 root、dispose 证据。 |
| R6 | 提供可安装的 `@oh-my-dsh/mini-ptc` bundle、准确中英文说明、兼容范围和本地 tarball 证据；`standard` 仍是默认预设。 | pack、clean consumer、disposable Web profile 和 README 检查。 |

## 固定依据

- [Mini PTC 选型调研](../../research/mini-ptc-selection.md)：记录旧版、当前 DSH PTC 契约以及 Zephyr 的风险和取舍。
- [旧版 Mini PTC README](https://github.com/omdsh-dev/mini-ptc/blob/11d3dd2410161c3ac4829b20b1ec29647048a45c/README.zh.md) 与 [旧版 runtime/registry](https://github.com/omdsh-dev/mini-ptc/tree/11d3dd2410161c3ac4829b20b1ec29647048a45c)：保留单入口、程序绑定、runtime help、首轮发现和步骤 pinning 的行为依据。
- [Zephyr `ptc-describe.ts`](https://github.com/morlay/zephyr/blob/21c07bc429bfdcce110f4f9edb6e889a1d6eba32/packages/agent-ex/session-mode/src/ptc-describe.ts)：固定 commit `21c07bc429bfdcce110f4f9edb6e889a1d6eba32`；分组目录返回标题/判据，按组返回正文与 d.ts。
- 安装版 `@deepseek-ai/dsh-tool-registry-ptc`、`@deepseek-ai/dsh-tools`、`@deepseek-ai/dsh-system-prompt` 的 0.3.0-rc.1 契约：官方 root 提供 `run_code`、`bindings()`、SDK renderer、step pinning 和 nested pipeline；工具 guidance 与 SDK section 可按 Agent scope 控制。
- 安装版 Web `ptc.patch.yml`：是工具集合、row 顺序、平台条件和 provider config 的唯一实现基准；实施时必须重新读取实际文件，不凭本计划复制一份过时清单。

## 目标行为

1. **预设相同工具。** `preset-mini-ptc` 复制所选 shipped `ptc` 基线的全部工具 rows、config、平台条件和 compaction/context rows；不删除 delegation、workflow、MCP、document、plugin 或其它现有 PTC 能力。仅把 PTC root row 换成 Mini PTC plugin，并额外注册一个仅在程序 `tools` namespace 中可用的 `help` binding。
2. **隐藏初始目录。** Mini PTC root 对模型只提供 `run_code`。覆盖或过滤本 scope 的完整 `tools:sdk`、工具 guidance 和 MCP guidance；保留运行时、PTC 调用语法、权限/失败/取消等不含宿主工具名的说明。
3. **按需发现。** `tools.help({})` 返回组目录而不是全量工具名；`tools.help({ group })` 返回该组正文和官方 schema renderer 生成的 TypeScript 入参与返回类型。两者都必须通过 `inspect(await ...)` 显示，因为官方 PTC 的 discardCompletion 会隐藏 program completion value。helper 不执行工具、不扩大 allowlist、不写 durable session state。
4. **同源执行。** helper 每次从 `registry.bindings(exec.agent, exec.toolStep)` 取得当前步骤 snapshot；签名中出现的每个工具必须正是该程序可以调用的 definition。工具调用仍经过官方 nested pipeline。
5. **继承旧版首轮发现。** 首个 session 程序必须执行并 inspect `tools.help({})`，成功后才允许普通程序；首个程序失败不记录发现状态。guard 只接受 `inspect(await tools.help({}))`，因为直接 return/await 的 completion value 会被 PTC 丢弃。

## 明确不做

- 不再实现旧版自建 `MiniPtcRegistry`、自建 nested dispatch、parent token/host、审批、取消或结果投影；这些由当前官方 PTC root 负责。
- 不把旧版按工具名模糊匹配、进程内 pin/compaction top-5 prompt memory 作为首版必需能力；Zephyr 的组查询替代它们，返回值和会话历史已经足够。若审核要求恢复，再单独增加设计决策和持久化/恢复验收。
- 不把隐藏工具名当安全边界，不改变 host sandbox、policy、approval 或 profile 权限，不声明节省 token。
- 不覆盖 shipped `ptc`/`standard`，不改变默认 preset，不引入 swarm/多 Agent 新能力。

## 工作包顺序

1. [WP1 核心插件与 help](tasks/01-core-plugin.md)：官方 PTC root、隐藏 prompt、分组 helper、首轮 guard。
2. [WP2 Agent Preset](tasks/02-agent-preset.md)：以 shipped `ptc` 为基准创建同工具集合的 `mini-ptc`。
3. [WP3 包与文档](tasks/03-package-docs.md)：产品身份、peers、bundle、英中 README 和 artifact。
4. [WP4 真实集成验收](tasks/04-integration-acceptance.md)：真实 Loader/profile、prompt 隐藏、help 链路、权限和清理。

WP1 与 WP2 可分别准备，但 WP4 必须等 WP1–WP3 完成。每个工作包都以文档末尾的可检查条件结束；本计划已获批准，实施中发现的公开 API 偏差记录在设计决策与验收限制中。

## 计划文件

- [设计索引](design/README.md)
- [完整验收矩阵](acceptance.md)
