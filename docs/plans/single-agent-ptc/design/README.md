# Mini PTC 设计索引

## 阅读顺序

1. [架构](architecture.md)：Preset、root、prompt 和 helper 的边界。
2. [契约](contracts.md)：工具集合等价、help API、隐藏模型面和生命周期。
3. [流程](flows.md)：选择预设、首轮发现、按组查询、调用和清理。
4. [决策](decisions.md)：旧版与 Zephyr 的保留项、官方 PTC 适配和取舍。

## 权威材料

- [Mini PTC 选型调研](../../../research/mini-ptc-selection.md)。
- [插件契约](../../../dsh-plugin-contracts.md)。
- 旧版 Mini PTC commit `11d3dd2410161c3ac4829b20b1ec29647048a45c`。
- Zephyr commit `21c07bc429bfdcce110f4f9edb6e889a1d6eba32` 的 `ptc-describe.ts`、`ptc-sdk.ts`、tool groups 和 PTC executor。
- 安装版 DSH 0.3.0-rc.1 的 `dsh-tool-registry-ptc`、`dsh-tools`、`dsh-system-prompt` README/source，以及当前 Web `ptc.patch.yml`。

## 设计边界

本计划只增加一个 Agent Preset、一个官方 PTC root 的体验层和一个 program-only `help` binding。没有新的 client UI、durable 数据模型、独立 runtime、MCP client 或多 Agent orchestrator。工具描述的参数/输出类型始终由当前 DSH definition/schema 生成，计划文件不复制一份会过期的工具签名。
