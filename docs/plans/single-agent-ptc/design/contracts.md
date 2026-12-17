# 接口、配置和行为契约

## Package 与 preset

- package：`@oh-my-dsh/mini-ptc`；Cordis id 与 preset id：`mini-ptc`；bundle row：`preset-mini-ptc`；版本从旧版 `0.4.0` 进入计划中的 breaking `0.5.0`。
- 保留 BSD-3-Clause、`manifestVersion: 1`、host-only 约束；`private` 不设置，不导出 `./invariant`，不依赖 `invariants`。
- preset 的显示名称为 `Mini PTC`，order 使用当前可用的唯一位次；`standard` 仍默认，shipped `ptc` 不被 override。实际 order 在实施时读取当前 preset registry，不凭旧数字假设。

## Plugin 与 PTC root

- 公开 exports 为 `name`、`inject`、`Config`、`apply`；required services 至少为 `tools`、`systemPrompt`、`ptcRuntime`，版本与当前 DSH 0.3.0-rc.1 peers 对齐。
- `apply` 使用官方 `PtcToolRegistry`，entry 名为当前 PTC 的 `run_code`，`host: 'bound'`；注册 help 后调用官方 `mountRoot()`。不实现自己的 `ToolRegistry`、`ToolExecutionPipeline`、parent token、host inheritance、approval 或 result renderer。
- runtime 必须是 TypeScript，program format 只接受当前官方 PTC 支持的 `function-body`/`scoped-repl`（若实际 Host 增加格式，先更新计划和提示词契约）。timeout、sandbox 和 runtime state 归 Host，不复制到 Mini config。

## help program binding

| 项 | 契约 |
| --- | --- |
| 名称 | `help`；只在 PTC program namespace 中存在，不是 model-direct tool。若宿主已有同名 definition，内部使用不冲突的别名，但模型 API 仍是 `help`。 |
| 参数 | `{ group?: string }`；省略 `group` 返回组目录；指定组返回该组正文和声明。空对象等同省略。 |
| 返回 | `{ text: string }`；render 为纯文本。裸 `help()` prelude 可打印并返回 `text`，以保留旧版调用体验。 |
| 组目录 | 每行 `group — title：guideline`；只列当前 snapshot 中非空的组，不列成员名和完整 schema。 |
| 组详情 | 依次返回组用法、当前组成员的说明和一块 [TypeScript SDK](#typescript-sdk) 声明。 |
| authority | 每次由 `registry.bindings(exec.agent, exec.toolStep)` 读取；排除 `run_code` 与 `help` 自身。未知组返回当前组目录和明确提示，不返回全局未绑定工具。 |
| side effects | 纯读取；不执行 nested call，不触发 approval，不改变 restriction/allowlist，不写 session/prompt memory。 |
| 上限 | 目录与详情均设字符上限。详情优先缩短说明正文，再按完整方法签名裁切。响应标明是否省略了说明或成员。 |

## TypeScript SDK

初始 prompt 声明空接口、`tools` 和顶层 `help`。组名首次由 `help()` 返回，`group` 的类型为 `string`。`JsonValue`、`Image`、`inspect` 等通用声明按 runtime 契约固定提供。同一 DSH 版本和执行格式下，骨架文本独立于当前工具绑定。若声明 `ToolCallError`，其 `toolName` 用 `string`。

```ts
declare global {
  interface ToolsSdk {}
  const tools: ToolsSdk
  function help(args?: { group?: string }): Promise<string>
}
```

`help({ group })` 为该组生成一个 `declare global { interface ToolsSdk { ... } }` 声明块。按工具名稳定排序，每个实际绑定用一条 `name(args: Args): Promise<Output>` 方法签名。非常规成员名使用带引号的属性名，详情给出 `tools["member-name"](args)` 的访问方式。目录和详情使用当前 ToolStep 的绑定。多次查询得到的声明在绑定及其契约相同的条件下可合并，绑定变化后以当前查询为准。

- **参数。** 使用 `@deepseek-ai/dsh-tools` 的 `projectToolSchema(definition, false).parameters` 和 `@deepseek-ai/dsh-tool-registry-ptc` 包根的 `jsonSchemaToTs`。保留字段类型、必填与可选属性，以及 schema 提供的字段说明。
- **返回值。** 通常将 `definition.output.schema` 投影为类型。rc.1 的 PTC 另将 `read_image` 的成功返回适配为 `Image`，将 `cua` 的成功返回适配为 `Image` 或其 schema 类型。Mini 在一处维护这项版本对应关系，复用 `jsonSchemaToTs` 的 `unknown` 降级来表达无法投影的类型。发布包中的 `src/ts-types.ts` 和 `src/ptc.ts` 分别给出官方声明及执行行为。 [DSH PTC 0.3.0-rc.1 发布包](https://registry.npmjs.org/@deepseek-ai/dsh-tool-registry-ptc/-/dsh-tool-registry-ptc-0.3.0-rc.1.tgz)
- **用途。** 声明供模型编写调用时参考。编译器检查生成的 SDK，实际程序由 DSH PTC 执行，并使用 Host schema 和 nested pipeline 校验。见 [TypeScript 声明验收](../acceptance.md#typescript-声明验收)。

## Group classifier

默认 group 只用于帮助阅读，不改变工具权限。至少覆盖 `fs`、`shell`、`web-access`、`ask`、`plan`、`swarm`、`skill`、`document`、`delivery`、`mcp:<server>` 和 `other`；实际成员由当前 definition name/guidance 动态求交集。组正文不得声称不存在的成员，示例优先使用本次返回的声明。

## Model-facing prompt invariant

Mini 的初始 system prompt 提供 `run_code` 的程序语法、[SDK 骨架](#typescript-sdk)、两阶段发现方式和通用执行约束。组名由 `help()` 提供，具体工具名、方法签名和工具指导由组详情提供。首轮 guard 的提示引导模型调用无参 `help()`。

## Step pinning 与权限

- `help`、声明和 nested call 都读取同一个 ToolStep；该 step 开始后新增/撤回的 provider 工具不改变已捕获 snapshot。
- help 展示某工具不扩大当前 step 的权限；若 definition 受 restriction/allow/deny/approval 影响，它必须从同一 effective binding projection 得到。下一轮变化由 Host 的新 ToolStep 决定。
- 直接调用任何宿主工具都以官方 `UNKNOWN_TOOL`/对应 policy error 失败；程序内调用仍经过官方 PTC pipeline。隐藏名称、help 输出和 prompt 过滤都不是 OS sandbox 或权限边界。

## Cleanup 与 failure

- 缺 runtime、错误 language/format、重复 root、prompt scope 冲突或任一激活失败必须回滚全部 registration。
- dispose 后不再有 root、help、Mini prompt section 或进行中的 Mini-owned work；官方 registry/runtime 的清理结果必须被真实 profile 观察到。
