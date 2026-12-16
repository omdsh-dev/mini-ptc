# WP4：真实 consumer 集成与验收

## 交付

把 WP1–WP3 装入与 `engines.dsh` 匹配的 disposable Web consumer，保存 R1–R6 的真实证据；package tests 通过不能替代本工作包。已获取官方 rc1 CLI/Web package，并在隔离 `DSH_HOME` 中验证 preset dump、133 行规范化 patch 对齐、scripts-disabled tarball peer/import 和 Cordis Context mount/disposal。WP4 仍未完成：Headless CLI 只以空 API-key 环境和不存在的 Session ID 做 preflight，按预期拒绝且未创建 sessions 目录；这不证明 Agent 或 Mini PTC mount。另用官方 `ToolStep.capture` 对比了 shipped PTC 与 Mini tarball 的 `run_code` direct root `name/description/parameters/output schema/host=bound` fields；这不包含完整 binding set。仍未从运行中的 Web/Headless Agent 导出完整有效 ToolStep、扫描真实首轮 prompt、执行 nested call、比较 PTC/Mini Agent 或验证完整 app teardown；未修改用户 profile。

## 执行步骤

1. 按 `dsh-plugin-test`、`dsh-plugin-compose`、`dsh-plugin-release` 和仓库 contract 选择受支持 Node、Loader、profile 和 artifact checks；记录实际版本、命令、profile 目录和未验证项。
2. 完成 fresh tarball install，读取 effective `mini-ptc` preset。建立同条件 PTC/Mini Agent，导出 ToolStep definitions 做完整集合比较；在 Windows/非 Windows 验证 Bash/PWSh gating。
3. 读取 Mini Agent 首个 system prompt：确认只出现 `run_code`、程序语法和 help 说明；用所有当前 PTC definition names、parameter keys、`tools:sdk`、`tool:`、`mcp:` 做扫描。
4. 运行 `run_code → inspect(await tools.help({})) → inspect(await tools.help({ group }))`，覆盖代表 group；用返回的 TypeScript 声明调用一个 harmless tool，并确认官方 policy/approval/guard/host/result/cancel 事件。
5. 临时检查首轮非 help 拒绝、未知 group、直接宿主工具拒绝、跨 Agent/step 不串漏、help 不触发执行/allowlist、重复 root/缺 runtime/错误 format 回滚。
6. dispose/fork/resume/restart 后重复检查 root、helper、prompt 和 runtime cleanup；确认没有自定义 prompt state 或进程内 cache 留存。
7. 在 disposable profile 验证 0.4.0→0.5.0 升级、旧 `run`/timeout override、英中 detail/icon rendering；最后执行 diff/status/`git diff --check`。

## 完成条件

- acceptance.md 的每个 R1–R6 都有命令、日志、dump、截图或明确的未验证记录；手工造 Context 不作为真实 profile 证据。
- 没有未解释的工具集合差异、prompt 泄漏、权限扩大、root 冲突、取消泄漏或 artifact 缺口。
- artifact 只供用户审核；不 commit、push、tag、publish，也不修改用户 profile。
