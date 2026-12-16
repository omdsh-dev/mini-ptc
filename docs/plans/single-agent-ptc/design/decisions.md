# 设计决策

## D1：借鉴旧版模型面，不复制旧版执行协议

保留旧版 Mini PTC 的高层行为：单一直接入口、其它工具只作为程序绑定、运行时 help、首轮 discovery guard、按 ToolStep 固定绑定和隐藏全量 SDK。当前 DSH 已提供正式 `PtcToolRegistry`、共享 pipeline、root lifecycle、nested token/host、policy、approval、取消和结果投影，因此这些底层行为必须由官方实现承载。

## D2：Mini PTC 的工具集合等于 shipped PTC

旧版 patch 是 subset，不能再作为新目标。新 preset 直接以当前 shipped `ptc` 的 effective rows 为基准，包含 delegation、workflow、MCP、document、delivery、plugin/profile 等所有现有 PTC 能力和平台条件。只有 direct root 的呈现方式不同；helper 是元 binding，不计入宿主工具集合。

## D3：模型面隐藏，权限面不隐藏

通过 scoped prompt override/filter 删除全量 SDK 和工具 guidance，令模型初始不知道工具名和参数；不通过 deny mask、allowlist 或删 row 来实现隐藏。模型能否执行仍完全由当前 PTC ToolStep、Host policy、approval、guard 和 sandbox 决定。

## D4：help 按组而非按工具名查询

Zephyr 的 `describe_tool()` 先给组目录，再给组正文和 d.ts；Mini PTC 保留两阶段交互，但按 D8 使用 PTC 公共程序 namespace `tools.help(...)`。`tools.help({})` 不列出所有工具名，`tools.help({ group })` 才返回该组工具名、用途、parameters/output TypeScript 声明。这样同时满足“模型初始不知道有什么工具”和“模型能获得可执行参数”。

## D5：签名、可见目录和执行来自同一 snapshot

Zephyr 调研发现按需描述可能读取全局 registry，而执行 allowlist 在下一轮才生效，容易造成过度暴露或时序错觉。本计划不激活按需组，不让 help 改权限；每次从当前 `registry.bindings(agent, toolStep)` 求组、渲染、执行。显示的 definition 与当前程序可调用的 definition 必须是同一个对象/版本。

## D6：保留首轮 discovery，暂不保留 prompt memory

旧版要求每个 session 的第一个程序调用 help；计划保留并真实验收。首轮程序使用 `inspect(await tools.help({}))` 并通过正常 PTC 输出呈现目录；发现状态只由当前 Session 自有的成功 `tool/ptc-dispatch` durable event 推导。官方 registry 设置了 `discardCompletion: true`，因此 return/await completion value 不会显示；inspect 形式同时兼容 `function-body` 和 `scoped-repl`。真实 Agent smoke 还确认 scoped-REPL 会拒绝顶层 `return`。旧版的模糊工具名、精确 pin、compaction top-5 和进程内 prompt state 不属于四项新需求，首版不实现。

## D7：工具说明不承诺 token 节省

隐藏初始 SDK 改变上下文形状，但首轮/按组 help 会增加调用。计划只测量初始 prompt token、help round-trip、详情长度和代表任务成功率，不预先声称更省 token。

## D8：使用 `tools.help` 而不是裸 `help()`

实施验证了 DSH 0.3.0-rc.1 的公开 API：`PtcToolRegistry` 将工具绑定暴露在 PTC 程序 `tools` namespace 中；官方 registry 以 `discardCompletion: true` 运行程序，所以 helper 示例为 `inspect(await tools.help({}))` / `inspect(await tools.help({ group }))`，让渲染后的文本经官方 inspect 输出显示。定义仍仅作为 PTC root 的 program binding，模型 direct root 仍只有 `run_code`。`tools.help` 从当前 `registry.bindings(agent, toolStep)` 读取，不改变按步骤 pinning 或权限语义。

本机安装的 `@deepseek-ai/dsh-web-app` 基线为 0.3.0-rc.2，而本次批准并实现的 package peers/`engines.dsh` 固定为 0.3.0-rc.1。未在当前用户 profile 安装/切换版本；0.3.0-rc.2 的 preset YAML 不能作为证明 rc1 effective-row parity 的证据。匹配版本的真实 profile compose、工具集合对照和完整 nested-call 测试仍未验证。
