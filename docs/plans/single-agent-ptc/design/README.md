# Mini PTC 设计索引

## 阅读顺序

1. [架构](architecture.md)：Preset、root、prompt 和 helper 的边界。
2. 查阅工具集合等价、help API、TypeScript SDK、初始 prompt 和生命周期时读[契约](contracts.md)。
3. [流程](flows.md)：选择预设、首轮发现、按组查询、调用和清理。
4. [决策](decisions.md)：旧版与 Zephyr 的保留项、官方 PTC 适配和取舍。

## 权威材料

- [Mini PTC 选型调研](../../../research/mini-ptc-selection.md)。
- [Zephyr PTC TypeScript SDK 设计研究](../../../research/zephyr-typescript-sdk-design.md)：解释模型可见类型 API、旧版 JSON Schema help 的差异及运行时 type-strip 边界。
- [插件契约](../../../dsh-plugin-contracts.md)。
- 旧版 Mini PTC commit `11d3dd2410161c3ac4829b20b1ec29647048a45c`。
- Zephyr commit `21c07bc429bfdcce110f4f9edb6e889a1d6eba32` 的 `ptc-describe.ts`、`ptc-sdk.ts`、tool groups 和 PTC executor。
- 安装版 DSH 0.3.0-rc.1 的 `dsh-tool-registry-ptc`、`dsh-tools`、`dsh-system-prompt` README/source，以及当前 Web `ptc.patch.yml`。

## 设计边界

交付包括一个 Agent Preset、官方 PTC root 的模型呈现层和一个 program-only `help` binding。
