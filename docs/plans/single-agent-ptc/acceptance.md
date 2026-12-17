# Mini PTC 完整验收矩阵

> 验收只能在计划获批并完成实现后执行；本文件不是发布授权。所有无法在真实 profile 观察到的结论必须标为未验证。

## 需求追踪

| ID | 必须观察到的结果 | 失败即不通过 |
| --- | --- | --- |
| R1 | 同一版本/平台下，Mini PTC ToolStep 的宿主 definition 集合与 shipped PTC 逐名、逐 schema、逐 config、逐 gating 相同；包含 delegation、workflow、MCP、document、delivery 等 PTC 行。 | 任一 PTC 工具缺失、额外隐藏 allowlist、平台条件不同，或只验证 YAML 未验证 effective ToolStep。 |
| R2 | 直接工具集合只有 `run_code`。新 Agent 的初始 prompt 提供空 `ToolsSdk`、通用 `help` 签名和 PTC 执行说明，工具与组通过运行时发现。 | 初始 SDK、示例或指导提前暴露工具或组的可用性、参数或方法签名，或模型能直接调用宿主工具。 |
| R3 | 首个 `run_code` 的 `help()` 成功返回组目录；随后 `help({ group })` 返回正文、当前成员 description 和可供 `tools` 调用的 TypeScript 方法声明。 | 返回静态过时清单、只返回组名、缺方法参数/输出类型、或组查询执行了宿主工具。 |
| R4 | help、声明和 nested call 使用同一 Agent/ToolStep 的绑定。查询前后绑定与权限相同。 | 全局 registry 泄露、跨 Agent/step 串漏、help 改变绑定或绑定外的工具可调用。 |
| R5 | 官方 PTC root/runtime/pipeline 保持 policy、approval、guard、host、取消、结果和 dispose 语义；每 scope 一个 root，无 Native fallback。 | 自建第二套 pipeline、重复 root 未失败、取消/卸载泄漏，或安全结论来自隐藏名称。 |
| R6 | package、bundle、preset UI、英中 README、clean consumer 和本地 tarball 一致；standard 默认不变。 | artifact 缺文件/peer、metadata 失真、真实 preset 不可选择或未记录兼容边界。 |
| R7 | 实际 help 组详情可合并到同一个 `ToolsSdk`，参数和返回类型与 PTC 调用契约一致。证据见 [TypeScript 声明验收](#typescript-声明验收)。 | 声明无法合并、非法调用通过类型检查、工具名无法访问或返回声明与实际程序值不符。 |

## 真实链路

1. 在受支持 Node（`^24.22.3 || >=26.13.1`）和匹配 DSH Host 下执行 frozen install、format/lint/type/test/build。记录版本与完整命令。
2. `pnpm pack --dry-run --json` 检查 `lib`、patch、locale、README、icon、exports/files 和 peers；plain Node 从 public exports 加载，不把 Host runtime 打进包。
3. 将 tarball 装入 disposable Web profile，读取 resolved `preset-mini-ptc`、effective rows、provider diagnostics 和 Agent scope；禁止手工伪造 Context 代替真实 Loader。
4. 在同一 disposable profile 建立一个 shipped `ptc` Agent 和一个 Mini PTC Agent，导出两者 ToolStep definitions 后做集合等价比较；Windows/非 Windows 各验证一次对应 shell gating。
5. 抽取初始 system prompt 和 direct tool schemas，按 [Prompt 与 help 断言](#prompt-与-help-断言) 核对暴露边界。
6. 执行 `run_code → help() → help({ group }) → tools.<declaredTool>(args)`，覆盖文件/搜索、Shell、Web、ask、plan/todo、delegation/workflow、document/delivery 和一个 MCP/动态组（若 profile 提供）。保存实际声明，执行 [TypeScript 声明验收](#typescript-声明验收)。
7. 临时验证：直接调用任一宿主工具被拒；未知组不泄漏；另一个 ToolStep 的工具不出现；help 不触发 approval/执行；限制/deny/approval/guard 仍有效；取消后 nested work quiescent。
8. 验证重复 root、缺 runtime、错误 program format、prompt scope 冲突和 activation failure 都回滚；dispose 后 root、help、prompt sections 和运行时状态均清理。
9. 验证 new/fork/resume Agent 的 preset scope 和首轮 help guard；验证 0.4.0→0.5.0 disposable upgrade 不遗留旧 `run`/timeout override。

## Prompt 与 help 断言

- 初始 direct schema 集合只有 `run_code`。对照当前 bindings 检查 prompt 的 SDK、示例和指导段，确认只暴露 [SDK 骨架](design/contracts.md#typescript-sdk) 和通用 PTC 说明。用两套不同绑定检查同一版本和执行格式下的骨架文本一致。同名的通用字段或词语本身不算暴露工具。
- `help()` 返回有效分组的名称、标题和用途判据。收集每个组详情，确认成员及签名来自对应 ToolStep，正文引用的工具在当前组内。
- 返回内容必须注明当前 group 为空或未知；不得把未知组当作全局搜索入口。
- 记录初始 prompt token、首轮 help 往返次数、组详情长度和代表任务成功率；不把“隐藏 schema”表述成必然节省 token。

## TypeScript 声明验收

1. 把实际生成的骨架和至少两个来自等价绑定的组声明放入带 `export {}` 的 TypeScript module。使用仓库的 TypeScript 编译器以 `strict` 和 `noEmit` 检查。
2. 用点号访问普通成员，用字符串索引访问带连字符的成员。验证可省略可选字段并读取已声明的异步返回值。使用 `@ts-expect-error` 验证缺少必填字段、字段类型错误和返回值类型错误。
3. 将代表性声明与实际 PTC 调用结果对照，覆盖普通 schema 返回和 [图片输出适配](design/contracts.md#typescript-sdk)。保存输入声明、编译结果和程序返回值。编译检查发生在验收阶段，PTC 执行继续使用 Host 校验。

## 保留测试与证据

阶段按仓库 unstable TEST-POLICY 执行：保留一个 Loader export + 一个真实 ToolStep binding/help/nested-call success path，并在同一路径断言 dispose；错误、安全、平台和 profile 场景用真实组合或临时检查记录。所有 fixture 计入 `T`，按源码行 classifier 重算 `T/(P+T)`，目标 ≤15%，硬上限 30%。

最终交付前必须保存：effective preset dump、ToolStep 集合比较、prompt 扫描、help 输出、生成的 TS declaration fixture 及编译结果、nested call 结果、failure/cleanup 结果、pack 清单、命令/版本、git diff/status 和 `git diff --check`。没有发布、commit、push 或修改用户 profile。
