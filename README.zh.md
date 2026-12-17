# @oh-my-dsh/mini-ptc

面向 DeepSeek Harness 的可选 **Mini PTC** Agent 预设。它提供与官方 `ptc`
预设相同的宿主工具，但用两阶段、带类型的运行时发现替代生成的全量 SDK。

[English](README.md) | 中文

## 功能

- **单一直接入口。** 模型只能直接调用 `run_code`；官方 `ptc` 预设中的每个
  工具仍作为 `run_code` 程序内的绑定存在，不删除、不缩小任何工具行。
- **初始短提示。** 初始上下文只有空 `ToolsSdk` 接口、`tools: ToolsSdk`、
  `help(args?: { group?: string }): Promise<string>` 和通用运行说明；不包含
  宿主工具名、组名、参数、输出 schema、逐工具 guidance 或全量 SDK。
- **先看组目录。** 每个会话的第一个程序只能恰好是 `await help()`（
  `function-body` 格式也可 `return await help()`）。它打印并返回当前可用
  组和每组一句用途判据，暂时不列具体工具成员和参数。
- **按需获取 TypeScript。** `await help({ group: "<group>" })` 打印并返回该组
  用途、当前成员 description，以及扩展同一个 `ToolsSdk` 的声明
  `name(args: Args): Promise<Output>`。声明保留必填/可选字段和字段文档；
  非标识符名称用带引号的属性名，并通过方括号调用。
- **同源绑定。** 分组、签名和 nested call 使用当前 Agent/ToolStep 的官方
  PTC 绑定快照。`help` 只读：不调用宿主工具、不触发审批、不扩大权限。

```ts
// 初始模型可见骨架摘要；实际措辞在提示词中。
declare global {
  interface ToolsSdk {}
  const tools: ToolsSdk;
  function help(args?: { group?: string }): Promise<string>;
}
```

## 要求

- DSH 版本 `<=0.4.0`（`engines.dsh`）及与之匹配的 Web/standard bundle
  宿主包。本仓库记录的运行时验证使用 `0.3.0-rc.1`，未包含 `0.4.0` 实测。
- TypeScript PTC runtime，格式为 `function-body` 或 `scoped-repl`（rc.1 Node
  runtime 的默认 persistent 模式）。其他格式在激活时拒绝。
- Node `^24.22.3 || >=26.13.1`，以及 Web 基础环境提供的官方服务
  （`tools`、`systemPrompt`、`ptcRuntime`）和标准预设平面。
- 预设行引用随宿主提供的工具包（如文件、命令、Web、技能、委派、文档和插件
  管理）。没有这些包的裸 profile 无法使用本预设。

## 安装并选择预设

在本仓库构建并打包：

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm pack
```

将得到的本地 tarball 装入 Web profile，例如：

```sh
dsh plugin --profile web add /absolute/path/to/oh-my-dsh-mini-ptc-0.6.0.tgz
```

验证时使用 Plugin Manager 或 CLI 的隔离 profile。然后在 Web 的 Agent Presets
界面为会话选择 **Mini PTC**（或设为默认）。包本身不改变 `standard` 的默认地位，
也不覆盖官方 `ptc` 预设。

## 使用运行时 API

`help` 与 `tools` 仅在 `run_code` 程序内可用：

```ts
// 每个会话的第一个程序；function-body 格式也可 return await help()。
await help()
```

它只列出组。随后加载一个组：

```ts
// 裸 help 包装会打印并返回文本；run_code 不展示程序返回的 completion。
const details = await help({ group: "<group>" })
inspect(details) // 只显示需要看的输出
```

组详情包含组用途、当前成员描述和一段 TypeScript 声明，形式如下：

```ts
declare global {
  interface ToolsSdk {
    some_member(args: {
      /** 必填输入。 */
      required: string;
      /** 可选输入。 */
      optional?: number;
    } & Record<string, JsonValue>): Promise<{
      ok: boolean;
    }>;
  }
}
```

声明是写调用时的类型指导。运行时擦除类型注解，不会对模型程序执行 `tsc`；
实际参数和权限仍由宿主校验和官方 nested pipeline 执行。返回的 program 值
可以是 `Image`；`read_image` 声明为 `Promise<Image>`，`cua` 声明为
`Promise<Image | 其 schema 输出>`，与 rc.1 的程序返回值适配一致。

`await tools.<name>(args)` 调用程序绑定；名称不是合法标识符时写
`await tools["quoted-name"](args)`。失败会以带 `toolName` 的 `ToolCallError`
拒绝。用 `inspect(...values)` 显示选中的程序输出。

### 首轮发现

该存活会话的第一个程序必须恰好为 `await help()`；`function-body` 格式还允许
`return await help()`。复合程序、组查询或工具调用会在 runtime 启动前被拒绝。
只有外层 `run_code` 结果成功后才在内存中按 Session 记录发现，因此首个程序
失败不会消除门槛。插件重载或新 Agent/Session 都重新要求发现；后续程序可
在需要时再次调用 `help` 获取当前视图。

### 报告与上限

`help()` 只返回当前绑定中非空的组。组目录上限 20,000 字符，单个组详情上限
60,000 字符；发生省略时明确标记说明文字或完整方法声明被截断。目录用途判据
和成员描述由当前快照推导，不维护随包发布的静态工具 schema 清单。

## 配置

`Config` 直接使用官方 `@deepseek-ai/dsh-tool-registry-ptc` 的调用限额 schema：

| 字段 | 默认值 | 含义 |
| --- | --- | --- |
| `maxSubCallsPerMinute` | `1024` | 按运行时 timeout 的分钟数计算嵌套调用尝试额度。 |
| `maxParallelSubCalls` | `10` | 可并发的安全 nested call 上限；`1` 为串行。 |

runtime 超时、sandbox 策略、审批、host、取消与保留状态归官方 runtime/registry，
不复制到本插件配置中。

## 升级到 0.6.0

0.6.0 更新包版本和声明的 DSH 范围（`<=0.4.0`），运行时 API 相对 0.5.0 不变。
移除旧 tarball，安装 0.6.0。

0.5.0 曾是 breaking 版本：单一入口改为官方 `run_code`，发现 API 从按工具名
改为 `await help()` / `await help({ group })`。若 Web profile 覆盖中仍保存
0.4.0 的 `preset-mini-ptc` 配置（`toolName`、`timeoutMs`、`maxTimeoutMs`），
删除这些覆盖或把该预设重置为新 bundle 的配置，再重新选择 Mini PTC；这些字段
已不再属于插件配置。

## 设计说明

- `PtcToolRegistry` 提供 root、nested pipeline、并发、取消、审批、结果投影和
  清理。本插件不实现第二套 registry/dispatcher。
- 官方 `tools:sdk`、`tools:ptc-only`、`tool:*`、`mcp:*` section 只在 Mini PTC
  scope 内隐藏。随宿主提供的 `context:file-reference`、
  `ui:deliverable-file-references` 与 `app:web-surface` 也在此 scope 隐藏，
  避免发现前出现宿主工具名或工具组词汇；权限、审批、策略等通用约束和其他
  Agent 不受影响。
- Mini preset 的宿主工具集合是 rc.1 shipped `ptc` 的完整复制；只替换预设
  身份、顺序、显示文案和 PTC root 行。
- 隐藏名称只是呈现边界。直接调用宿主工具失败是因为 root 只提供 `run_code`；
  程序内调用仍经过所有官方校验和策略阶段。
- 按需发现增加了往返，也可能增加上下文工作量；本包不承诺或假设节省 token。

## 开发

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm run fmt:check
pnpm run lint
pnpm test
pnpm run build
pnpm pack --dry-run --json
```

`tests/` 包括纯 help/SDK 测试、配有小型进程内 runtime 替身的真实 rc.1
`SystemPrompt` + `ToolRuntime` + `PtcToolRegistry` 组合测试，以及和 rc.1 shipped
PTC 预设的基线比较；声明夹具由仓库 TypeScript 编译器检查。验证记录见
[研究目录索引](docs/README.md)。

## 许可证

BSD-3-Clause。原 Mini PTC SVG 图标沿用同项目 BSD-3-Clause 提交
`11d3dd2410161c3ac4829b20b1ec29647048a45c` 的版本。
