# Mini PTC 预设计划

> 状态：已实施（2026-12-17）。本目录记录已批准的设计、实施顺序和验收；实际交付、证据与已观察边界见[实现与验收记录](../../verification.md)。

## 目标

把当前插件模板实现为一个可选的 `Mini PTC` Agent Preset。设计同时继承旧版 Mini PTC 的单入口、隐藏工具、运行时发现和按步骤绑定模型，以及 Zephyr 的分组目录、按组用法和 TypeScript 声明；执行仍使用当前 DSH 的官方 PTC root 和 runtime，不复制旧版的 PTC 执行协议。

Mini PTC 提供与同版本 Web shipped `ptc` 相同的宿主工具绑定。模型直接调用 `run_code`，从空 `ToolsSdk` 开始，通过 `help()` 获取组目录，再通过 `help({ group })` 获取可合并的工具方法声明。

## 需求追踪

| ID | 必须交付 | 验收证据 |
| --- | --- | --- |
| R1 | 创建 `mini-ptc` 预设；同一平台、同一 Web 版本下，宿主工具绑定集合与 shipped `ptc` 完全相同。 | effective ToolStep 绑定集合逐名比较，平台 Shell 条件也相同。 |
| R2 | 模型不知道有哪些宿主工具：初始 prompt 不出现工具名、组名、工具参数、工具成员签名或 `tool:*`/`mcp:*` 指导段；只出现没有具体成员的 SDK 骨架。 | 真实 Agent 首个步骤的 prompt 抽取和名称/schema 扫描；`ToolsSdk` 为空接口，`help` 的 group 类型为通用 `string`。 |
| R3 | 模型通过程序内 `help` 发现工具。无参数返回分组及每组一句使用判据；指定组返回组用法正文、工具描述和可供 `tools` 调用的 TypeScript 方法声明。 | 真实 `run_code → help() → help({ group })` 链路；返回内容与当前步骤绑定同源。 |
| R4 | `help` 仿照 Zephyr `describe_tool()`，但不改变权限。可见目录、声明和实际 nested call 都使用同一个 Agent/ToolStep 快照。 | 受限工具、未知组、跨步骤调用、直接调用和取消/卸载检查。 |
| R5 | 复用官方 PTC 的 root、runtime、nested pipeline、policy、approval、guard、host、结果和取消语义；每个 Agent scope 只有一个 root。 | Loader/真实 profile 的成功、失败、重复 root、dispose 证据。 |
| R6 | 提供可安装的 `@oh-my-dsh/mini-ptc` bundle、准确中英文说明、兼容范围和本地 tarball 证据；`standard` 仍是默认预设。 | pack、clean consumer、disposable Web profile 和 README 检查。 |
| R7 | 按组扩展同一 `ToolsSdk` 接口。每条方法签名将实际工具名、参数和 `Promise<Output>` 对应起来。 | 真实声明通过多组合并和正反调用编译检查，代表性返回类型与 PTC 运行值一致。见 [TypeScript 声明验收](acceptance.md#typescript-声明验收)。 |

## 固定依据

- [Mini PTC 选型调研](../../research/mini-ptc-selection.md)：记录旧版、当前 DSH PTC 契约以及 Zephyr 的风险和取舍。
- [旧版 Mini PTC README](https://github.com/omdsh-dev/mini-ptc/blob/11d3dd2410161c3ac4829b20b1ec29647048a45c/README.zh.md) 与 [旧版 runtime/registry](https://github.com/omdsh-dev/mini-ptc/tree/11d3dd2410161c3ac4829b20b1ec29647048a45c)：保留单入口、程序绑定、runtime help、首轮发现和步骤 pinning 的行为依据。
- [Zephyr PTC TypeScript SDK 设计研究](../../research/zephyr-typescript-sdk-design.md)：固定 commit 的 `ptc-sdk.ts`、`ptc-describe.ts`、`groups.ts` 和类型声明测试；记录稳定接口壳、分组查询、增量方法签名及 DSH 类型提示边界。
- 目标 Host DSH `0.3.0-rc.1` 提供官方 PTC root、`bindings()`、nested pipeline 和 scope-local prompt API。类型生成所用的公开导出与程序返回类型见 [SDK 契约](design/contracts.md#typescript-sdk)。
- 安装版 Web `ptc.patch.yml`：是工具集合、row 顺序、平台条件和 provider config 的唯一实现基准；实施时必须重新读取实际文件，不凭本计划复制一份过时清单。

## 目标行为

1. **预设相同工具。** `preset-mini-ptc` 复制当前 shipped `ptc` 的全部工具 rows、config、平台条件和 compaction/context rows；不删除 delegation、workflow、MCP、document、plugin 或其它现有 PTC 能力。仅把 PTC root row 换成 Mini PTC plugin，并额外注册一个程序专用 `help` binding。
2. **隐藏初始目录。** Mini PTC root 对模型只提供 `run_code`。覆盖或过滤本 scope 的完整 `tools:sdk`、工具 guidance 和 MCP guidance；保留运行时、PTC 调用语法、权限/失败/取消等不含宿主工具名的说明。
3. **按需发现。** 首次 `help()` 响应公开组名。组详情通过 TypeScript 接口合并给 `tools` 补充成员。实现骨架和方法声明时读取 [SDK 契约](design/contracts.md#typescript-sdk)。
4. **同源执行。** helper 每次从 `registry.bindings(exec.agent, exec.toolStep)` 取得当前步骤 snapshot；签名中出现的每个工具必须正是该程序可以调用的 definition。工具调用仍经过官方 nested pipeline。
5. **继承旧版首轮发现。** 首个 session 程序固定为一次 `help()`（允许返回值或直接 await），成功后才允许普通程序；首个程序失败不记录发现状态。本计划将这个额外 round-trip 作为兼容旧版的明确行为。

## 明确不做

- 不再实现旧版自建 `MiniPtcRegistry`、自建 nested dispatch、parent token/host、审批、取消或结果投影；这些由当前官方 PTC root 负责。
- 不把旧版按工具名模糊匹配、进程内 pin/compaction top-5 prompt memory 作为首版必需能力；Zephyr 的组查询替代它们，返回值和会话历史已经足够。若审核要求恢复，再单独增加设计决策和持久化/恢复验收。
- 不把隐藏工具名当安全边界，不改变 host sandbox、policy、approval 或 profile 权限，不声明节省 token。
- 不覆盖 shipped `ptc`/`standard`，不改变默认 preset，不引入 swarm/多 Agent 新能力。

## 工作包顺序

1. [WP1 核心插件与 help](tasks/01-core-plugin.md)：官方 PTC root、隐藏 prompt、类型化 SDK 骨架和增量分组声明、首轮 guard。
2. [WP2 Agent Preset](tasks/02-agent-preset.md)：以 shipped `ptc` 为基准创建同工具集合的 `mini-ptc`。
3. [WP3 包与文档](tasks/03-package-docs.md)：产品身份、peers、bundle、英中 README 和 artifact。
4. [WP4 真实集成验收](tasks/04-integration-acceptance.md)：真实 Loader/profile、prompt 隐藏、help 链路、权限和清理。

WP1 与 WP2 可分别准备，但 WP4 必须等 WP1–WP3 完成。每个工作包都以文档末尾的可检查条件结束；实现阶段仍须先得到本计划审核通过。

## 计划文件

- [设计索引](design/README.md)
- [完整验收矩阵](acceptance.md)
