# 运行和清理流程

## 1. 安装与选择

1. 将本地 tarball 装入 disposable Web profile；bundle 插入 `preset-mini-ptc`。
2. Agent Presets UI 显示 `Mini PTC`；用户显式选择后才创建该 preset scope，`standard` 仍是默认。
3. Mini scope 安装与 shipped `ptc` 相同的 provider/tool rows；Mini plugin 最后启动，确认 TypeScript runtime 和 scope 没有其它 root。缺依赖或重复 root 时失败，不 fallback 到 Native。
4. 官方 PTC root 把 `run_code` 放入 direct ToolStep，把所有 PTC tool definitions 放入 program bindings；Mini prompt override 隐藏 binding guidance/SDK。

## 2. 首轮发现

1. 模型只能直接发起 `run_code`。第一个程序为 `inspect(await tools.help({}))`；必须 inspect，因为官方 PTC 丢弃 program completion values。
2. Mini transport 在执行前检查首轮源码；其它源码拒绝且不建立 discovery 状态。成功后，返回 Zephyr 风格的组目录并进入会话历史。
3. 组目录只表达“有哪些类别、何时查看”，不列具体宿主工具名、参数或 schema。

## 3. 查询组详情

1. 模型下一轮通过 `run_code` 执行 `inspect(await tools.help({ group: "fs" }))`；program binding 的 canonical value 为 `{ text: string }`，inspect 会把该值的 host-rendered text 输出给模型。
2. `tools.help` 从该次 transport 的 `agent` 与 `toolStep` 读取 bindings，过滤 `run_code`/`help`，按 group 求交集。
3. 返回组正文、成员 description 和官方 TypeScript declarations；当前程序可调用的工具恰与声明一致。未知组只返回目录和提示，不泄漏全局 registry。

## 4. 执行宿主工具

1. 模型根据已返回的声明在后续 `run_code` 中写 `await tools.<name>(args)`（`<name>` 不包含 `tools.`），可用 `Promise.all` 遵守官方并发规则。
2. 每个 nested call 由官方 PTC pipeline 处理 definition、参数校验、policy/approval/guard、host、timeout、结果渲染和取消；Mini helper 不绕过任何阶段。
3. 当前步骤结束后，工具集合变化只在下一步生效。模型直接调用宿主工具仍然失败，因为 root 只提供 `run_code`。

## 5. 停止、卸载和恢复

- transport abort 时，官方 runtime/pipeline 等待 owned nested work 到 quiescence；不遗留 promise、子进程或 host token。
- Agent/profile dispose 时，官方 root 先清理 accepted calls/runtime state，再由 Mini fiber 移除 helper、prompt override 和 root selection。
- fork/resume/new Agent 必须分别验证 preset scope、root 和首轮 guard；不能依赖父 Agent 的内存 Map。
- 0.4.0→0.5.0 升级在 disposable profile 验证：旧 `run`/timeout 配置不能静默改变新 root；README 给出重新选择 Mini PTC 的步骤。
