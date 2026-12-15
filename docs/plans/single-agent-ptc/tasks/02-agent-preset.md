# WP2：与 shipped PTC 等工具集合的 Agent Preset

## 交付

在 Web profile bundle 插入 `preset-mini-ptc`。它不是 coding subset，而是当前 shipped `ptc` 的完整工具/上下文复制基线，只替换 root plugin；覆盖 R1、R5。

## 执行步骤

1. 读取当前安装版 Web `ptc.patch.yml`、preset registry 和 package catalog；列出全部 child rows、config、`disabled` 条件、group/isolate、context 和 compaction 行。旧版 patch 只作为历史 UX 参考，不作为工具清单。
2. 创建 preset id `mini-ptc`、显示名 `Mini PTC`、说明“单入口 run_code，工具通过程序内 help 按组发现”；order 使用当前 registry 中未占用的位次。不要 override `standard`/`ptc`，不要修改默认。
3. 复制 shipped `ptc` 的全部有效 rows：包括 delegation/subagent、workflow、MCP、document/delivery、plugin/profile（若当前 PTC 有）、Shell、Web、fs/search、jobs/schedule、skill、plan/todo/goal、ask、present 和 compaction。保留原 config 和平台 gating。
4. 将 PTC root row 替换为 `@oh-my-dsh/mini-ptc`；不要并列挂官方 PTC root，也不要在 Mini preset 重装 runtime。检查 bundle dependencies，只有实际缺失的 package 才补声明。
5. 记录 PTC 与 Mini 的 expected diff：root package/id 和新增 program-only help。任何宿主工具 row 的删除、改名、config/gating 改动都必须阻止完成并更新计划。

## 完成条件

- bundle patch 可解析，Preset UI 能选择 Mini PTC，`standard` 仍默认，shipped `ptc` 配置不变。
- 真实 Web Agent 中，Mini ToolStep 去除保留名 `help` 后与 PTC ToolStep 逐名/逐 schema/config/gating 相等；不是只比较 YAML 文本。
- Mini scope 只选择一个官方/本插件 PTC root；加载、切换、卸载无第二 root 或 Native fallback。
