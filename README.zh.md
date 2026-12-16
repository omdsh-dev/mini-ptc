# Mini PTC

[English](README.md) | 中文

Mini PTC 是面向 DeepSeek Harness 的 host-only Cordis 插件和可选 Agent 预设。它复用官方 PTC root 与 runtime，同时保持较小的模型直连面：只有 `run_code` 是模型可直接调用的工具，当前能力通过 TypeScript 程序按需发现。

## 工作方式

- `preset-mini-ptc` 声明复制了开发时检查的 shipped Web PTC preset 中完整的 PTC provider 和工具 rows；`standard` 仍是默认预设。隔离的 DSH `0.3.0-rc.1` Base+Mini profile 中，真实 Agent smoke 确认 `ptc` 和 Mini 暴露相同的单一 direct `run_code` ToolStep schema。完整 Web bundle 尚未验证能否启动。
- Mini PTC 挂载官方 `PtcToolRegistry`，只将 `run_code` 直接暴露给模型。宿主工具仍可由程序通过当前 Agent/ToolStep bindings 使用。
- 每个 Session 的第一个程序都必须调用并检查不含成员名称的目录：`inspect(await tools.help({}))`。它会显示当前可用分组和各组简短用途说明。
- 使用目录中列出的准确 group ID；例如仅当目录包含 `fs` 时再调用 `inspect(await tools.help({ group: "fs" }))`，读取组说明、当前工具描述、参数类型和输出类型。PTC 会丢弃程序 completion value，因此必须显式 `inspect` help 结果才能显示 Host 渲染的文本。
- 这些示例适用于两种受支持的 TypeScript 格式（`function-body` 与 `scoped-repl`），且不依赖顶层 `return` 语句。

- 在程序内使用 `await tools.<tool_name>(args)` 调用已声明工具；调用仍经过官方 PTC nested-call pipeline。

`tools.help` 仅是程序 binding，不是第二个模型直连工具。它读取当前执行 ToolStep 捕获的 definitions，不执行宿主工具，也不授予或修改权限。Prompt 过滤和首轮 guard 只是使用体验，不是安全边界；Host policy、approval、guards、host 选择、runtime 和 sandbox 仍然有效。

## 宿主服务与生命周期

函数插件需要宿主提供 `tools`、`systemPrompt` 和 `ptcRuntime` 服务。它使用空配置 schema，只接受 TypeScript runtime 的 `function-body` 或 `scoped-repl` 程序格式。官方 `PtcToolRegistry` 拥有 `run_code` root；`tools.help` 是程序 binding。Cordis fiber disposal 负责卸载 root、help binding、prompt sections 和事件处理器。

首程序 guard 检查 Session 持久的 `tool/ptc-dispatch` events；只有由当前 Session 自有序列产生的成功 help dispatch 才满足发现条件。它不依赖进程内状态，只是使用体验限制，不是安全边界。

## 安装与选择预设

将 `@oh-my-dsh/mini-ptc` bundle 安装到兼容的 DSH profile，然后在 Agent preset 选择器中显式选择 **Mini PTC**。该 bundle 只增加可选预设；它不会覆盖 `ptc`，也不会更改默认的 `standard` 预设。

package manifest 将 DSH 兼容范围精确限定为 `0.3.0-rc.1`，Node.js 为 `^24.22.3 || >=26.13.1`。未声明兼容其它 DSH 版本。虽然 patch 最初基于本机安装的 rc2 bundle，但也已与 registry 中的 `@deepseek-ai/dsh-web-app@0.3.0-rc.1/presets/ptc.patch.yml` 比较：只规范化 preset metadata/order 并替换官方 PTC root package 后，133 条非空行完全一致。scripts-disabled 的隔离 rc1 profile 也通过 peer 检查和 tarball 导入。隔离的 Base+Mini Agent smoke 也确认 direct ToolStep schema 一致，并通过模型发出的嵌套调用验证了目录与分组帮助进入后续请求历史。完整 Web bundle 尚未验证能否启动。组合 profile 前请检查 [package.json](package.json) 中的 `engines` 与 peer dependencies。

## 开发与验证

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm run lint
pnpm run fmt:check
pnpm run build
pnpm pack --pack-destination ./artifacts
```

测试使用真实 Cordis Loader、`ToolsService`、`SessionProjectionRegistry` 和 `SystemPrompt`，并通过受控 PTC runtime 隔离程序执行。仅 `SessionDataService` 的测试子类被限定为 state registration，不会创建或打开 Session。测试验证 Loader 导出形状、唯一 direct root、help 格式与 ToolStep lookup、durable 首轮发现 guard、prompt 过滤和 fiber disposal。scripts-disabled 的隔离 rc1 profile 另外通过配置组合、peer 解析与 tarball 导入；production tarball 的 Cordis smoke 检查了 root 和 prompt 清理。官方 `ToolStep.capture` 对 shipped PTC 与 Mini 得到相同的 `run_code` 投影（name、description、parameters、output schema 和 bound host mode）。单独的 headless Agent smoke 使用固定本地 adapter，确认目录和分组帮助通过嵌套调用进入后续请求历史，且 Agent teardown 成功。完整 Web bundle 启动尚未验证。

本仓库使用 BSD-3-Clause 许可证。它不捆绑 PTC runtime，也不复制 DSH 工具实现；DSH API 通过 peer dependencies 声明。
