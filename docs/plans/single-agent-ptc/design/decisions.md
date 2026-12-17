# 设计决策

## D1：借鉴旧版模型面，不复制旧版执行协议

保留旧版 Mini PTC 的高层行为：单一直接入口、其它工具只作为程序绑定、运行时 help、首轮 discovery guard、按 ToolStep 固定绑定和隐藏全量 SDK。当前 DSH 已提供正式 `PtcToolRegistry`、共享 pipeline、root lifecycle、nested token/host、policy、approval、取消和结果投影，因此这些底层行为必须由官方实现承载。

## D2：Mini PTC 的工具集合等于 shipped PTC

旧版 patch 是 subset，不能再作为新目标。新 preset 直接以当前 shipped `ptc` 的 effective rows 为基准，包含 delegation、workflow、MCP、document、delivery、plugin/profile 等所有现有 PTC 能力和平台条件。只有 direct root 的呈现方式不同；helper 是元 binding，不计入宿主工具集合。

## D3：模型面隐藏，权限面不隐藏

通过 scoped prompt override/filter 删除全量 SDK 和工具 guidance，令模型初始不知道工具名和参数；不通过 deny mask、allowlist 或删 row 来实现隐藏。模型能否执行仍完全由当前 PTC ToolStep、Host policy、approval、guard 和 sandbox 决定。

## D4：help 按组而非按工具名查询

Zephyr 的 `describe_tool()` 先给组目录，再给组正文和 TypeScript 声明；Mini PTC 将名称改为 `help`，保留两阶段交互。`help()` 不列工具成员名，`help({ group })` 才返回该组用途、parameters/output 及可直接对应 `tools` 调用的类型化方法声明。

## D5：签名、可见目录和执行来自同一 snapshot

Zephyr 调研发现按需描述可能读取全局 registry，而执行 allowlist 在下一轮才生效，容易造成过度暴露或时序错觉。本计划不激活按需组，不让 help 改权限；每次从当前 `registry.bindings(agent, toolStep)` 求组、渲染、执行。显示的 definition 与当前程序可调用的 definition 必须是同一个对象/版本。

## D6：保留首轮 discovery，暂不保留 prompt memory

旧版要求每个 session 的第一个程序调用 help；这能确保模型先看到组目录，计划保留并真实验收。旧版的模糊工具名、精确 pin、compaction top-5 和进程内 prompt state 不属于四项新需求，且不能作为 durable source of truth，首版不实现；help 返回值进入正常会话历史即可。

## D7：工具说明不承诺 token 节省

隐藏初始 SDK 改变上下文形状，但首轮/按组 help 会增加调用。计划只测量初始 prompt token、help round-trip、详情长度和代表任务成功率，不预先声称更省 token。

## D8：把 PTC 工具建模为渐进合并的 TypeScript SDK

采用 Zephyr 的接口合并方式。每条方法签名让模型在同一处看到 `tools` 的成员名、参数和返回值。Mini 将分组名留到第一次 `help()` 响应，因此初始签名用 `group?: string`。目标 DSH rc.1 的 SDK 渲染器输出全量参数和返回类型映射，Mini 复用包根的类型转换器并生成按组的方法签名。 [SDK 契约](contracts.md#typescript-sdk) · [Zephyr 研究](../../../research/zephyr-typescript-sdk-design.md)
