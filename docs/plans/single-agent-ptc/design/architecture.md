# 架构和模块职责

## 目标组合

```text
Web profile
  ├─ shipped preset ptc（作为工具集合基准）
  └─ 用户选择 preset mini-ptc
       ├─ persona / instructions / time / compaction 与 ptc 相同
       ├─ 与 ptc 相同的全部 tool rows、config 和平台 gating
       └─ @oh-my-dsh/mini-ptc（最后加载）
            └─ 官方 PtcToolRegistry（Agent scope 唯一 root）
                 ├─ direct entry: run_code
                 ├─ program bindings: 当前 PTC ToolStep 全集
                 ├─ program-only binding: tools.help({ group? })
                 └─ official nested pipeline / runtime / reset / disposal
```

## 三个模型面

| 面 | 内容 | 来源 |
| --- | --- | --- |
| 直接模型面 | 只有 `run_code` 及不含工具名的 PTC/help 使用说明。 | 官方 PTC root + Mini scope prompt override。 |
| 程序绑定面 | shipped `ptc` 的全部工具 definition，加 program-only `tools.help` 元工具。 | 当前 Agent/ToolStep 的 `bindings` snapshot。 |
| help 说明面 | 组目录、组正文、每个成员的 description、parameters/output TypeScript 声明。 | 同一 snapshot + 官方 `projectToolSchema`/`renderToolsSdk`。 |
这三面不能混淆：隐藏 direct schema 不是删除工具，help 也不是授权器。

## 模块职责

- `src/index.ts` / `src/config.ts`：function-plugin 门面和空 Loader config；不暴露自定义执行协议。
- `src/runtime.ts`：校验 TypeScript runtime，构造官方 `PtcToolRegistry`，注册 help，挂载唯一 root，并在该 Agent scope 安装 prompt override/filter；所有 disposer 由同一 fiber 持有。
- `src/help.ts`：定义 program-only `help`，校验首轮源码，并将当前 definitions 按稳定 classifier 分组，生成目录/用途判据/组正文；调用官方 schema projection/renderer，不复制 JSON Schema。
- `src/help.ts`：由 `createHelpDefinition()` 定义 `{ group?: string }` 与 `{ text: string }`，通过 `registry.bindings(exec.agent, exec.toolStep)` 读取同一步定义，排除 `run_code` 和 helper 自身；不 dispatch、不改 allowlist、不缓存。
- `src/runtime.ts`：生成稳定的小型 PTC/help prompt，说明 `run_code`、程序语法、`inspect(await tools.help({}))`/`inspect(await tools.help({ group }))` 和 `tools.<name>(args)`；不得把任何宿主工具名、参数或完整 SDK 放入初始文本。
- `cordis.patch.yml`：声明 `preset-mini-ptc`，复制当前 `ptc` 的 provider/tool rows，最后替换 root row 为本插件。

## Prompt 隐藏策略

1. 官方 root 的 `tools:sdk` 和 `tools:ptc-only` section 是现成 PTC 入口；Mini scope 对同名 section 提供自己的小骨架，或在 scope-local assemble hook 中替换 SDK 内容。
2. 当前 scope 的 `tool:*` 和 `mcp:*` guidance 不进入 Mini 初始 prompt。过滤必须限定在 Mini Agent scope，不能删除父 profile 或 sibling Agent 的 section。
3. 保留不含具体工具名的 runtime 语法、执行失败、取消、approval/policy 和 sandbox 事实；隐藏说明不等于删掉安全约束。
4. prompt 抽取验收必须扫描所有当前 PTC definition name，确认初始 assembly 没有泄露；仅出现 `run_code`、`tools.help` 和通用语法不算泄露。
如果当前公开 API 无法做到 scope-local 覆盖，WP1 必须先记录最小 host seam 和失败原因；不得退回到并列第二个 root 或复制官方 nested pipeline。

## 工具集合等价

在同一 DSH/Web 版本、同一平台、同一 Agent restriction 和同一 preset provider 状态下，比较：
- `ptc` 的 ToolStep host definitions；
- `mini-ptc` 的 ToolStep host definitions 去除保留名 `help` 后的 definitions。
两边必须逐名、逐 schema/config、逐平台 gating 一致；`run_code` 是同名 direct entry，所有其它 definitions 都只作为 program binding。任何缺少 delegation、workflow、MCP 或其它 PTC row 的情况都算计划失败，不以“coding subset”替代相等。

## 生命周期

- preset scope 启动后先确认 `tools`、`systemPrompt`、`ptcRuntime` 和 TypeScript/program format，再构造 root；缺依赖或已有 root 时激活失败并回滚。
- root 只由官方 `mountRoot()` 选择；不同时安装 shipped PTC root，不自动 fallback 到 Native root。
- unload/dispose 顺序由官方 registry/runtime 负责结束 accepted programs、nested calls、process state 和 reset；随后移除 help、prompt sections、root selection 和插件 fiber。
- 不保存自定义 prompt state、工具计数、pin 或全局 Map；会话历史中的 help 返回值是模型的发现事实。
