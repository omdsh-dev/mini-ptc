# Mini PTC 完整验收矩阵

> 验收只能在计划获批并完成实现后执行；本文件不是发布授权。所有无法在真实 profile 观察到的结论必须标为未验证。

## 需求追踪

| ID | 必须观察到的结果 | 失败即不通过 |
| --- | --- | --- |
| R1 | 同一版本/平台下，Mini PTC ToolStep 的宿主 definition 集合与 shipped PTC 逐名、逐 schema、逐 config、逐 gating 相同；包含 delegation、workflow、MCP、document、delivery 等 PTC 行。 | 任一 PTC 工具缺失、额外隐藏 allowlist、平台条件不同，或只验证 YAML 未验证 effective ToolStep。 |
| R2 | 新 Agent 首个 prompt 只有 `run_code`、程序语法、`inspect(await tools.help({}))`/`inspect(await tools.help({ group }))` 使用方式和通用执行约束；没有任何宿主工具名、参数、输出、完整 SDK、`tool:*`/`mcp:*` guidance。 | prompt 扫描发现任一当前 binding 名或完整 schema，或模型能直接调用宿主工具。 |
| R3 | 首个 `run_code` 以 `inspect(await tools.help({}))` 显示组目录；随后以 `inspect(await tools.help({ group }))` 显示正文、当前成员 description、parameters/output TypeScript 声明。 | 未 inspect 可见文本、返回静态过时清单、只返回组名、缺参数/输出声明、或组查询执行了宿主工具。 |
| R4 | help、声明和 nested call 来自同一 Agent/ToolStep snapshot；显示工具可以按声明调用，未显示工具不能通过程序越权；help 不修改权限。 | 全局 registry 泄露、跨 Agent/step 串漏、help 激活 allowlist 或显示与执行不一致。 |
| R5 | 官方 PTC root/runtime/pipeline 保持 policy、approval、guard、host、取消、结果和 dispose 语义；每 scope 一个 root，无 Native fallback。 | 自建第二套 pipeline、重复 root 未失败、取消/卸载泄漏，或安全结论来自隐藏名称。 |
| R6 | package、bundle、preset UI、英中 README、clean consumer 和本地 tarball 一致；standard 默认不变。 | artifact 缺文件/peer、metadata 失真、真实 preset 不可选择或未记录兼容边界。 |

## 真实链路

1. 在受支持 Node（`^24.22.3 || >=26.13.1`）和匹配 DSH Host 下执行 frozen install、format/lint/type/test/build。记录版本与完整命令。
2. `pnpm pack --dry-run --json` 检查 `lib`、patch、locale、README、icon、exports/files 和 peers；plain Node 从 public exports 加载，不把 Host runtime 打进包。
3. 将 tarball 装入 disposable Web profile，读取 resolved `preset-mini-ptc`、effective rows、provider diagnostics 和 Agent scope；禁止手工伪造 Context 代替真实 Loader。
4. 在同一 disposable profile 建立一个 shipped `ptc` Agent 和一个 Mini PTC Agent，导出两者 ToolStep definitions 后做集合等价比较；Windows/非 Windows 各验证一次对应 shell gating。
5. 抽取 Mini 初始 system prompt，扫描所有 effective definition name、参数 key、`tools:sdk`、`tool:`、`mcp:`；确认只剩 `run_code`、program-only `tools.help` 和通用约束，且首轮与组查询都显式使用 `inspect(await tools.help(...))`，使 host-rendered help 文本通过官方 PTC 输出显示。
6. 执行 `run_code → inspect(await tools.help({})) → inspect(await tools.help({ group })) → inspect(await tools.<declaredTool>(args))`；至少覆盖文件/搜索、Shell、Web、ask、plan/todo、delegation/workflow、document/delivery 和一个 MCP/动态组（若匹配 DSH profile 提供）。
7. 临时验证：直接调用任一宿主工具被拒；未知组不泄漏；另一个 ToolStep 的工具不出现；help 不触发 approval/执行；限制/deny/approval/guard 仍有效；取消后 nested work quiescent。
8. 验证重复 root、缺 runtime、错误 program format、prompt scope 冲突和 activation failure 都回滚；dispose 后 root、help、prompt sections 和运行时状态均清理。
9. 验证 new/fork/resume Agent 的 preset scope 和首轮 help guard；验证 0.4.0→0.5.0 disposable upgrade 不遗留旧 `run`/timeout override。

## Prompt 与 help 断言

- `inspect(await tools.help({}))` 的文本只能包含当前非空 group 的名称、标题和用途判据，不出现该组成员名。
- `inspect(await tools.help({ group }))` 的声明由当前 definition schema 生成；对照一次 `projectToolSchema`/官方 SDK renderer 的输出，不能手写快照作为唯一证据。
- 返回内容必须注明当前 group 为空或未知；不得把未知组当作全局搜索入口。
- 记录初始 prompt token、首轮 help 往返次数、组详情长度和代表任务成功率；不把“隐藏 schema”表述成必然节省 token。

## 保留测试与证据

阶段按仓库 unstable TEST-POLICY 执行：保留一个 Loader export + 一个真实 ToolStep binding/help/nested-call success path，并在同一路径断言 dispose；错误、安全、平台和 profile 场景用真实组合或临时检查记录。所有 fixture 计入 `T`，按源码行 classifier 重算 `T/(P+T)`，目标 ≤15%，硬上限 30%。

## 本轮实现限制

本机安装的 `@deepseek-ai/dsh-web-app` 仍是 `0.3.0-rc.2`，但已从 registry 获取匹配目标的 `@deepseek-ai/dsh@0.3.0-rc.1` CLI 和 `@deepseek-ai/dsh-web-app@0.3.0-rc.1`。隔离 DSH_HOME 的 default/effective config dump 均包含 Mini preset/root；与官方 rc1 `ptc.patch.yml` 比较时，仅规范化 preset metadata/order 和替换 PTC root package 后，133 条非空行完全相同。production tarball 在 scripts-disabled、peer-complete disposable profile 中通过 peer check 和 Node import，并经 pinned Cordis `Loader.unwrapExports` 和真实 `Context.plugin`、Host ToolsService/SystemPrompt/SessionProjectionRegistry 与拒绝持久化的 SessionData fixture 检验唯一 `run_code` root、program-only help section 和卸载清理（4 个 prompt change events、root registry unavailable）。只以空 API-key 环境和不存在的 Session ID 执行 Headless CLI preflight；按预期返回 `session does not exist`，且没有创建 sessions 目录。这只证明 CLI 的安全拒绝路径，不构成 Agent 创建或 Mini PTC mount 证据。另以 rc1 官方 PTC registry module 与 production Mini tarball 在同一真实 Host fixture 中分别运行 pinned `ToolStep.capture`，比较 `run_code` 的 name/description/parameters/output schema/host=`bound`，结果完全相同；这只覆盖 direct root 的模型可见字段，不含完整 PTC binding set。本轮补做真实 Loader/Agent 的 direct-root parity 与首轮提示观察，但仍未导出 PTC 完整 program-binding 集合、对完整 Host 工具名清单扫描 prompt，也未完成成功的 nested-help chain；故 R1 的完整 effective ToolStep equality、R2 的完整 prompt 扫描、R3/R4 成功 help/nested 调用和 R6 完整 profile 行为仍未验证。没有修改用户 profile，也未运行 pnpm 拦截的四个 install hooks。13 项 Vitest 覆盖真实 Cordis Loader/ToolsService/SystemPrompt 生命周期、direct root、help formatter/ToolStep lookup、Session-owned discovery guard 和 prompt filter/disposal，但 PTC 测试 runtime 有意拒绝执行程序。

追加的运行期检查：官方 rc1 `loadProfileDirectory()`/`readProfilePatches()`/`boot()` 在 TEMP profile 解析 Base + Mini、无跳过 bundle，并通过本次启动 overlay 启用 registry、关闭 telemetry/外部模型 adapters；composition inventory 为 `mini-ptc` 与 `ptc`。真实 `ctx.agents.create()` 创建了这两个 preset 的 Agent，以本地 fake `LlmAdapter` 分别驱动首轮请求；两边实际 `ToolStep.capture()` 都只声明 `run_code`，首个 `GenerateOptions.tools` 的名称、说明和参数 schema 完全相同。Mini 首轮 system prompt 已捕获并包含 program-only help 指引，但完整 Host 工具清单尚未扫描，不能据此声称 prompt 无所有宿主名称或 schema。第一次 harmless help 尝试由于本地测试输入漏必填 `description`、随后又使用了 scoped REPL 不接受的顶层 `return` 而失败；保护逻辑拒绝了错误后的下一条未发现程序。更正为 await-only 后，后续复跑受 TEMP package tree 缺失 `@deepseek-ai/cosmokit/lib/index.js` 阻塞，故成功目录/组详情和 nested-help round-trip 仍无证据。没有选择外部 provider或执行 Host capability，Agent session logs 均写于独立 TEMP homes，随后已清除；用户 profile 未修改。

最终交付前必须保存：effective preset dump、ToolStep 集合比较、prompt 扫描、help 输出、nested call 结果、failure/cleanup 结果、pack 清单、命令/版本、git diff/status 和 `git diff --check`。没有发布、commit、push 或修改用户 profile。
