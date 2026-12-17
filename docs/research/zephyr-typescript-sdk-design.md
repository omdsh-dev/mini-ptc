# Zephyr 的 PTC TypeScript SDK 设计研究

> 研究范围：解释用户转述的作者意见“原版的 TypeScript 定义没有用好”，核对 Zephyr 如何把工具变成模型可用的 TS API，并指出当前 Mini PTC 计划尚未明确的设计点。本轮只新增本研究记录；不改计划、不改产品代码、不使用 SubAgent。

## 结论摘要

作者原话由用户转述，未附原始讨论链接，因此本报告不声称独立验证该引语的语境。对 Zephyr 固定提交源码的核对显示，最有证据支持的解释是：关键不只是把 JSON Schema 转写为 TypeScript 字符串，而是把 PTC 工具集表达成一个**可渐进扩展、输入/输出成对、可由 `tools` 调用的 TypeScript SDK 面**。

Zephyr 在 system prompt 里放稳定的 `ToolsSdk` 全局接口与 `tools: ToolsSdk`，由 `describe_tool` 获取某组的具体成员；每组返回 `declare global { interface ToolsSdk { tool(args: Args): Promise<Output> } }` 片段。声明以同一 interface 增量合并，工具名与参数、返回类型在每个方法签名中相互关联。它还用字面量 union 表达可查询组，正确处理非 TypeScript identifier 的工具名，并把工具用法随类型声明一起交付。

这与旧版 Mini PTC 的差异明确：旧版按工具名查找并直接打印参数/输出 JSON Schema；它没有把工具面建模为可渐进扩展的 TS 调用接口。当前计划已经要求 `help({ group })` 返回参数与输出 TypeScript 声明，因此并非“完全没涉及 TypeScript”；缺口在于没有定义这些类型**如何组成 SDK、如何和 `tools` 成员及查询参数精确对应、如何渐进合并、以及输出类型如何匹配运行时值**。

## 一手源码核验

### 1. Zephyr 的模型面：稳定接口壳 + 分组签名

- [`ptc-sdk.ts`（固定 commit）](https://github.com/morlay/zephyr/blob/21c07bc429bfdcce110f4f9edb6e889a1d6eba32/packages/agent-ex/session-mode/src/ptc-sdk.ts#L1-L39) 明确把 system SDK 设计成 `interface ToolsSdk` 加 `declare const tools: ToolsSdk`；工具成员不铺成全量大表。`describe_tool` 的 `group` 参数由当前组名生成 TypeScript 字面量 union。
- 同文件 [`renderTools`](https://github.com/morlay/zephyr/blob/21c07bc429bfdcce110f4f9edb6e889a1d6eba32/packages/agent-ex/session-mode/src/ptc-sdk.ts#L43-L68) 将一次组查询渲染为声明片段；组目录查询和组详情查询分开。
- [`groups.ts`](https://github.com/morlay/zephyr/blob/21c07bc429bfdcce110f4f9edb6e889a1d6eba32/packages/agent-ex/session-mode/src/guidance/groups.ts#L79-L99) 的 `renderToolsDeclaration` 把每个工具渲染成方法签名：`name(args: Args): Promise<Output>`，并包在可重复声明的 `interface ToolsSdk` 中。非法裸标识符的名字采用带引号属性名；[`ptc-sdk.ts`](https://github.com/morlay/zephyr/blob/21c07bc429bfdcce110f4f9edb6e889a1d6eba32/packages/agent-ex/session-mode/src/ptc-sdk.ts#L43-L58) 另外给出索引访问提示。
- [`ptc-describe.ts`](https://github.com/morlay/zephyr/blob/21c07bc429bfdcce110f4f9edb6e889a1d6eba32/packages/agent-ex/session-mode/src/ptc-describe.ts#L10-L38) 将每条 schema 转为 `args` / `output` TypeScript 类型文本；[`describeTools`](https://github.com/morlay/zephyr/blob/21c07bc429bfdcce110f4f9edb6e889a1d6eba32/packages/agent-ex/session-mode/src/ptc-describe.ts#L61-L80) 按组输出标题、使用判据或相应组声明；组正文、当前工具描述与声明在同一返回中组织（同文件 L87-L124）。JSON Schema 到 TS 类型的转换由 Zephyr 从 `@morlay/dsh-ptc` 导出的 `jsonSchemaToTs` 完成，而不是另写一套 schema 解释器。
- 关联的 [`ptc-sdk.spec.ts`](https://github.com/morlay/zephyr/blob/21c07bc429bfdcce110f4f9edb6e889a1d6eba32/packages/agent-ex/session-mode/src/__tests__/ptc-sdk.spec.ts#L26-L66) 特意断言 `ToolsSdk` 是可合并 interface、成员签名同时带 args 和 `Promise` output、破折号名称使用索引访问；这为“作者所指重点在 TypeScript 定义设计”提供了比 README 概述更直接的源码证据。相关测试检查生成文本；本次没有发现这些测试对每个返回片段调用 TypeScript 编译器。

### 2. 组名与工具名的可见边界

Zephyr 并非让模型对工具领域一无所知：稳定 SDK 壳会给 `describe_tool` 的 `group` 参数提供当前可见组名的字面量 union；模型因此知道可以查询哪些**组**，但具体工具成员名和签名仍由按组查询返回。源代码见 [`renderSkeleton`](https://github.com/morlay/zephyr/blob/21c07bc429bfdcce110f4f9edb6e889a1d6eba32/packages/agent-ex/session-mode/src/ptc-sdk.ts#L20-L38) 和 [`ptcSdkText`](https://github.com/morlay/zephyr/blob/21c07bc429bfdcce110f4f9edb6e889a1d6eba32/packages/agent-ex/session-mode/src/ptc-sdk.ts#L78-L83)。

因此，若“模型不知道有什么工具”是指不透露工具成员名/参数，Zephyr 兼容：只先给组名，不给工具名和签名。若要求连组名也不进入初始上下文，则与 Zephyr 的字面量组 union 有区别：必须先通过无参 `help()` 取组目录，再取组声明；对应的静态 `group` 类型只能留作宽字符串，或通过其它安全的后续声明机制交付。这是产品取舍，不是两种说法可以同时默认为真。

### 3. 与旧版 Mini PTC 的差异

旧版 [`src/help.ts`](https://github.com/omdsh-dev/mini-ptc/blob/11d3dd2410161c3ac4829b20b1ec29647048a45c/src/help.ts#L80-L125) 的无参帮助列出实际工具名；精确工具帮助分别打印 description、原始 parameters JSON Schema 和 output JSON Schema。它另有首轮 help 检查及 prompt 状态管理。其设计实现了动态发现，但没有给模型一个以 `tools` 命名空间成员签名为主体的可合并 TypeScript 接口。参见同一 commit 的[中文 README](https://github.com/omdsh-dev/mini-ptc/blob/11d3dd2410161c3ac4829b20b1ec29647048a45c/README.zh.md)。

新计划的 `help()` 分组目录已经比旧版“先列所有工具名”更接近 Zephyr；`help({ group })` 返回 TS declarations 也覆盖了类型文本。但单纯“返回类型字符串”不能说明接口设计是否完成：需验证模型收到的片段是否能自然表达 `tools[name](args)`、是否对每个成员同时提供准确返回类型、重复查询是否能合并、动态工具名是否合法可达。

### 4. 当前 DSH SDK 已有的类型能力及限制

本次读取的 DSH 安装内 `@deepseek-ai/dsh-tool-registry-ptc` 版本是 `0.3.0-rc.3`（`package.json` 第 1–4 行）。它已经有强类型关联，不能简单概括成“原版没有工具类型”：

- 当前安装源码 [`PtcToolRegistry.renderSdk`](<C:/Program Files/DSH NEXT/resources/app.asar/node_modules/@deepseek-ai/dsh-tool-registry-ptc/src/index.ts#L133-L145>) 从当前 Agent/ToolStep 的 `bindings()` 生成 SDK；参数来自 `projectToolSchema`，canonical output 来自 definition 的 output schema。
- [`ts-types.ts`](<C:/Program Files/DSH NEXT/resources/app.asar/node_modules/@deepseek-ai/dsh-tool-registry-ptc/src/ts-types.ts#L296-L336>) 生成 `ToolArgsMap`、`ToolOutputMap`、`ToolName = keyof ToolOutputMap`，并以泛型 `K` 声明 `(args: ToolArgsMap[K]) => Promise<ToolOutputMap[K]>`。这同样将工具名、参数与返回类型对应起来；`renderKey` 也会为非标识符名称生成带引号的 key。
- 同文件 [`jsonSchemaToTs`](<C:/Program Files/DSH NEXT/resources/app.asar/node_modules/@deepseek-ai/dsh-tool-registry-ptc/src/ts-types.ts#L233-L248>) 把当前支持的 unified JSON Schema 映射为 TS 类型文本；不支持或畸形输入退化为 `unknown`。
- output 类型有真实返回值适配的特判：`read_image` 映射到 `Image`，`cua` 映射为 `Image | schemaOutput`。但同一源码 L316 留有 FIXME：应从工具声明的 adaptations 推导返回类型。目前这说明“output schema”不总等于程序实际收到的 output 类型，静态表述可能滞后于运行时 adapter。
- `ts-types.ts` L253 的执行说明明确写着：function-body 模式只接受可擦除的 TS 语法，类型注解是 advisory，代码运行时会 type-strip。也就是说，这些声明主要是模型编写程序时的 API 说明，**不是对每个 `run_code` 程序执行 `tsc` 的承诺**。实际参数/输出契约仍由工具 definition schema、PTC nested pipeline 和 Host validation 执行。

这也解释了 Zephyr 与 DSH 的关系：Zephyr 没有另造 schema 类型转换器，采用 DSH 的 `jsonSchemaToTs`，但重排模型 API 形状——从一次生成完整参数/返回 map 的对象式 SDK，改为稳定可合并 interface 加按组返回的每工具方法片段。二者都能建立类型关联；差异主要在模型可见面的结构、渐进披露和类型声明的组合方式。

## 当前 Mini PTC 计划的覆盖差距

当前 [Mini PTC 计划](../plans/single-agent-ptc/README.md) 的 R3 已写明按组返回用法、description、参数与输出 TypeScript 声明；[契约](../plans/single-agent-ptc/design/contracts.md) 也要求 schema 动态生成。因此准确说法是：计划**提到了 TS 类型内容，但尚未把 Zephyr 的类型设计本身规定为可验收行为**。具体未明确：

1. **SDK 主体类型。** `tools` 的稳定类型壳是什么；`help` 是 global 函数、`tools.help` 还是两者；组查询声明用何种声明形态并如何和 `tools.<name>` 对应。
2. **分组查询类型。** `group` 是任意 string，还是可见 group 的字面量 union；无参目录和详情的静态参数类型是否与运行时行为一致。
3. **增量兼容。** 多个 group 查询返回的声明如何组合，不重复声明互相冲突的 `tools`/map/type alias；同一 TypeScript program 的 schema 增量变化如何表示。
4. **成员准确性。** 每个工具的参数、required/optional、参数字段描述、输出类型必须成对生成；工具名含 `-` 等非常规字符时，给模型的调用表达必须有效。
5. **运行值对齐。** 用 definition 的参数 schema 能生成 input；output 需映射程序实际得到的 canonical/adapted result，不能只复制 JSON Schema 而忽略 `Image` 等 adapter。无法准确表达时应明确退化为 `unknown`，不能伪称精确。
6. **模型可用性验证。** 验收只比较返回字符串还不足以证明类型提示可用；至少要校验生成的声明结构/可合并性、代表性代码形状和实际 Host schema validation 的边界。若加 TS 语法检查，需明确其检查的是声明文本，不是 DSH runtime 会对模型程序做静态 type-check。

## 研究建议（供未来计划审核使用，不是计划修改）

- 把“类型化 PTC SDK 面”作为独立设计交付与验收项，而不是只写“help 返回 TypeScript”。先选定稳定 base interface / map 形式，以及每组 schema 如何增量并入。
- 明确知情边界：通常只公开 group 字面量，不公开具体工具成员；若用户要求初始上下文连 group 名也不透露，则采用先 `help()` 返回目录的两步发现，并接受首步 `group` 参数只能是 string 或不在静态 shell 中出现。
- 类型生成必须以本次 Agent/ToolStep bindings 为输入，保证每个声明中的方法正是该 program 可调用的工具；参数类型来自 definition 参数 schema，返回类型来自适配后的 program output contract。
- 优先评估官方 DSH map renderer 是否可被切片/适配为可增量合并的类型面。官方 renderer 已能按名关联 arguments 与 outputs，且负责工具 key 和 output 特例；若另写 Zephyr 式 method-interface renderer，应复用其 schema/adapter 来源而非另行维护静态签名。
- 分开报告两类保证：TS 声明是模型的调用指导；JSON Schema / nested pipeline 才是执行期验证。除非显式引入编译检查，不要把模型写出的 TS 描述为经过静态类型检查。

## 来源与复核范围

- Zephyr 源码固定版本：[`21c07bc429bfdcce110f4f9edb6e889a1d6eba32`](https://github.com/morlay/zephyr/tree/21c07bc429bfdcce110f4f9edb6e889a1d6eba32)，重点为 `ptc-sdk.ts`、`ptc-describe.ts`、`guidance/groups.ts` 和对应 `ptc-sdk.spec.ts`。
- 旧 Mini PTC 固定版本：[`11d3dd2410161c3ac4829b20b1ec29647048a45c`](https://github.com/omdsh-dev/mini-ptc/tree/11d3dd2410161c3ac4829b20b1ec29647048a45c)，重点为 `README.zh.md`、`src/help.ts`。
- DSH 类型信息来自本机 Desktop `app.asar` 中的 `@deepseek-ai/dsh-tool-registry-ptc@0.3.0-rc.3`。这是运行安装的源码证据；本研究未能独立取得对应 GitHub tag/raw 内容，故以本机 package/version 为准，不将 `0.3.0-rc.1` 计划基线当作当前源码。
- 作者原话未提供讨论链接；本报告仅验证源码设计与该评价相符的部分，不推测作者未公开的完整意图。
