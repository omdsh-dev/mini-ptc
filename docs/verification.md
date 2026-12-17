# Mini PTC 实现与验收记录

0.5.0 完整运行时验收 tarball SHA-256：`5ec6110ab14a8a4c6ec1d27d24ba6a364992873767102575d0d57e6f9d52a4ed`（`oh-my-dsh-mini-ptc-0.5.0.tgz`，19,041 bytes；见 [hash record](evidence/mini-ptc/tarball-sha256.txt)）。

日期：2026-12-17（Asia/Shanghai）。下列完整运行时验收的交付对象是 `@oh-my-dsh/mini-ptc@0.5.0` 的本地源码和 tarball；本轮没有 commit、push、tag、publish，也没有修改用户当前 profile。

> **当前版本 0.6.0。** `package.json` 的 `version` 已改为 `0.6.0`，`engines.dsh` 已改为 `<=0.4.0`；相对下列 0.5.0 实测，运行时源码与 peer/dev 依赖基线未变。0.6.0 通过了全部仓库门槛，并在隔离的 DSH `0.3.0-rc.1` Web profile 中重新安装和做了启动/probe smoke（30 个绑定、零泄漏、read 成功）。DSH `0.4.0` 在声明范围内但未实跑。详见 [0.6.0 元数据验证](evidence/mini-ptc/0.6.0-verification.md)。

## 实现范围

- 核心：`src/runtime.ts` 只使用官方 `PtcToolRegistry` 挂载 root，注册只读 `help` program binding，包装官方 `run_code.execute` 以提供裸 `help()` prelude 和首轮 guard；`src/help.ts`、`src/prompt.ts`、`src/prelude.ts` 是纯格式化/提示层。
- 模型面：初始只有空 `ToolsSdk`、`tools`、通用 `help(args?: { group?: string })` 和支撑类型；不包含具体工具名、组名、参数、成员签名、完整 SDK 或 host guidance。
- help：`help()` 返回非空组目录；`help({ group })` 返回该组用途、当前成员描述和可合并到 `ToolsSdk` 的方法声明。参数来自官方 `projectToolSchema` + `jsonSchemaToTs`；`read_image` → `Image`，`cua` → `Image | schema output`。
- 配置：`Config` 直接重导出官方 PTC 调用限额 schema（默认 `maxSubCallsPerMinute=1024`、`maxParallelSubCalls=10`）；没有旧版 `toolName`/`timeoutMs`/`maxTimeoutMs`。
- preset：`cordis.patch.yml` 是 rc.1 shipped `ptc` 的完整复制，仅将身份改为 `preset-mini-ptc`/`mini-ptc`，显示名/说明/order 改为 Mini PTC 的配置，并把 PTC root 行替换为 `@oh-my-dsh/mini-ptc`。
- 包：恢复 `@oh-my-dsh/mini-ptc`、0.5.0、旧图标、英中 locale 与 README；`files` 和 `exports` 只发布构建物、patch、locale、icon 和 README。

## 仓库门槛

在受支持 Node 上执行：DSH Desktop 自带 Node `v24.22.3`，pnpm `11.28.5`。

```text
pnpm install --frozen-lockfile                 PASS
pnpm run fmt:check                             PASS (18 files)
pnpm run lint                                  PASS (0 warnings, 0 errors)
pnpm typecheck                                 PASS
pnpm test                                      PASS (5 files, 28 tests)
pnpm run build                                 PASS (lib/index.js + lib/index.d.ts)
pnpm pack --dry-run --json                      PASS (10 files)
```

打包清单：`cordis.patch.yml`、`lib/index.js`、`lib/index.d.ts`、`LICENSE`、`package.json`、`README.md`、`README.zh.md`、`src/assets/icon.svg`、`src/assets/locale/en.json`、`src/assets/locale/zh.json`。

单元/集成测试覆盖：Loader namespace unwrap、官方 Config、非法 runtime/format、重复 root 回滚、宿主已有 `help` 名冲突、help 分组与尺寸截断、真实 rc.1 `SystemPrompt`/`ToolRuntime`/`PtcToolRegistry` 的 prompt 隐藏、首轮 guard、失败不提交 discovery、每 Session 状态、每 ToolStep pinning、直接调用拒绝、dispose 清理，以及严格 TypeScript 声明编译（正/反用例）。

## 真实 rc.1 Web profile 验收

验收在临时目录（`DSH_HOME` 指向临时路径）执行，没有写用户 profile。通过 `@deepseek-ai/dsh@0.3.0-rc.1` CLI 把本地 tarball 安装到 disposable `web` profile，使用官方 `runProfile()` 启动 Web profile、`agentPresets.list()` / `compositionInventory()` 审计 preset、`agents.create()` + `agentPresets.mount()` 创建真实 Agent，再经真实 `ctx.tools.execute()` 进入官方 root/ToolRuntime/Node PTC runtime。测试脚本没有发送模型 API 请求。

| 需求 | 观察结果 | 证据 |
| --- | --- | --- |
| R1 | `ptc` 与 `mini-ptc` 都只有直接工具 `run_code`；从真实 SDK 提取 30 个绑定，从 Mini help 提取同样 30 个，集合差为空；按 TypeScript AST 比较每个工具的 args 与 Promise 返回类型，30/30、0 差异；预设 patch 与 shipped rc.1 对比只改了计划允许的字段。 | [ptc names](evidence/mini-ptc/ptc-names.json) · [mini names](evidence/mini-ptc/mini-names.json) · [schema comparison](evidence/mini-ptc/schema-comparison.json) · [preset rows](evidence/mini-ptc/composition-inventory.json) |
| R2 | 初始 prompt 只有 `run_code` 作为 direct tool；`ToolsSdk` 为空。真实渲染 prompt 为 2,186 字符、4 个非空 sections（`harness:identity`、`deployment:persona-prefix`、`mini-ptc:prompt`、`harness:source`）；对 30 个宿主 tool name 与 9 个 group key 做词边界扫描均为空。 | [mini prompt](evidence/mini-ptc/mini-prompt.txt) · [tool leak scan](evidence/mini-ptc/leak-scan.json) · [group leak scan](evidence/mini-ptc/group-leak-scan.json) |
| R3 | 首个真实 `run_code` 的 `await help()` 成功返回 9 个非空组；逐组 `help({ group })` 返回组用途、30 个成员的描述与 9 个可合并的 TS 声明块。help 没有调用宿主工具。 | [help directory](evidence/mini-ptc/help-directory-result.json) · [all group results](evidence/mini-ptc/help-groups-result.json) |
| R4 | 单元集成测试验证 help/声明/nested call 使用同一 Agent/ToolStep 绑定快照，跨 step 变更需要新 step；未知组只返回目录；help 没有扩大直接或程序调用。 | [integration tests](../tests/integration.test.ts) · [real prompt](evidence/mini-ptc/mini-prompt.txt) |
| R5 | 真实 profile 中官方 PTC root 成功挂载并执行真实 Node runtime（默认 `scoped-repl` 和临时覆盖后的 `function-body`/per-call）；Agent/root dispose 后进程正常退出；单元测试覆盖重复 root、非法格式和故障回滚。 | [scoped-repl run](evidence/mini-ptc/real-profile3.log) · [function-body run](evidence/mini-ptc/real-profile5.log) · [profile inventory](evidence/mini-ptc/composition-inventory.json) |
| R6 | tarball 经 CLI 安装到临时 Web profile；preset roster 显示 `Mini PTC`/description/order 6，`standard` 仍为 default，`ptc` 仍保留；`compositionInventory` 中 Mini root row enabled 且 `fiberState=2`，无 broken。0.4.0→0.5.0 的临时 profile 升级安装也通过（见下）。 | [presets](evidence/mini-ptc/presets.json) · [inventory](evidence/mini-ptc/composition-inventory.json) · [default](evidence/mini-ptc/real-profile3.log) |
| R7 | 从真实 help 输出拼出 9 个声明块与初始骨架，严格 `tsc` 编译诊断为空，正例可赋值/调用，`@ts-expect-error` 反例都被拒绝。真实 Node runtime 的 `read_image({file_path:"pixel.png"})` 返回 image block（attachmentId、width=1、height=1），断言 `Image` 输出不是纸面声明。 | [actual declarations fixture](evidence/mini-ptc/real-sdk-fixture.ts) · [compiler diagnostics](evidence/mini-ptc/real-sdk-diagnostics.json) · [actual Image result](evidence/mini-ptc/image-result.json) |

### 真实文本与首次发现的补充观察

- 当前 shipped rc.1 Web profile 在完整 prompt 里有三个额外宿主说明段会提前出现工具/组词汇：`context:file-reference`（点名 `read`）、`ui:deliverable-file-references`（点名 `present`）和 `app:web-surface`（普通英文 `shell`）。Mini scope 的 scoped assemble filter 隐藏它们（另有两个官方 `tools:*` SDK 段与 `tool:*`/`mcp:*`），scope 外完全相同；这正是最终 0 泄漏扫描对应的版本。
- 最终 prompt 的 sections 只剩 identity、persona、`mini-ptc:prompt` 和 `harness:source`；后续读取仍在同一真实 Node runtime 中成功。
- Function-body 模式（`executionMode: per-call`）的 prompt 提供 `return await help()`；该程序成功打印并返回组目录，后续 `help({ group })` 与 `read` 也成功。默认 `scoped-repl` 要求 `await help()`，提示词明确顶层 return 不可用。
- 临时 profile 的 `agentPresets.defaultId` 为 `standard`；安装/升级没有改变它。

### 0.4.0 → 0.5.0 升级验证

另一个临时 `DSH_HOME` 的 Web profile 先用 rc.1 CLI 安装真实 npm `@oh-my-dsh/mini-ptc@0.4.0`，再把本地 `0.5.0` tarball 安装到同一 profile：依赖 spec 从 0.4.0 变为本地 tarball，组合中 `preset-mini-ptc` 的 order/description 更新，旧 `toolName: run`/`timeoutMs` 配置被新的 root 行取代；升级后同一个 Agent 对照仍为 30/30、0 泄漏且 read 成功。升级不需要用户数据或用户 profile。升级说明见 [README](../README.md) 与 [README.zh.md](../README.zh.md)。证据：[upgrade evidence](evidence/mini-ptc/upgrade-evidence.json) · [upgrade runtime](evidence/mini-ptc/real-profile-upgrade.log)。

### 尚未声称验证的内容

- 未向外部 LLM 发送真实对话（临时 profile 没有登录凭据）；prompt 是使用真实 Agent/session/modelSelection 经 `systemPrompt.assemble()` 得到的，工具执行直接经真实 `ctx.tools.execute()` 验证。
- 当前 rc.1 Web 组合中没有活跃的 `cua` binding（30 个 shipped ptc 工具中不含它）；`cua` 的 `Image |` 输出适配由纯测试/官方 rc.1 `ts-types.ts` 与 `ptc.ts` 的行为核对，不能把 `read_image` 的真实结果当作 `cua` 的实际调用结果。
- icon 和 locale 随 tarball 打包并与旧版/接口核对，但没有启动真实 Web 页面截图验证视觉呈现。
- 在仅列插件、没有显式安装 host peers 的临时 profile 中，`dsh plugin add` 的 pnpm 输出有预期 peer/engine warning；真实 DSH Loader 通过宿主安装解析这些 peers 并成功激活插件。正式发布仍需遵守仓库的 release 流程；本轮未发布。

## 实现后的脚手架清理

按 `dsh-plugin-scaffold` 的复制后裁剪规则和 `dsh-plugin-implement` 的收尾要求，
实现完成后已移除不适用于这个 host-only 项目的模板残留：

- 删除 `src/LAYOUT.md`、`tests/LAYOUT.md`，以及无项目自有宿主 patch 的
  `patches/LAYOUT.md`、`scripts/extract-patch.mjs`、`scripts/patch.sh`。
- 删除一次性或仅面向模板/浏览器面的本地 skills：`dsh-plugin-scaffold`、
  `dsh-plugin-align`、`dsh-plugin-template-upgrade`、`dsh-plugin-client`、
  `dsh-plugin-i18n`。
- 保留这个 host-only 项目持续开发与发布使用的本地 suite：
  `dsh-plugin-development`、`dsh-plugin-plan`、`dsh-plugin-implement`、
  `dsh-plugin-compose`、`dsh-plugin-test`、`dsh-plugin-release`。
- 同步更新 `AGENTS.md`、`docs/dsh-plugin-contracts.md` 及保留 skills 中的导航，
  删除 browser/client/template patch 与已删除 LAYOUT 的过时指引和链接。
