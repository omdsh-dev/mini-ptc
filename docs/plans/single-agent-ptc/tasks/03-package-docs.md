# WP3：包身份、兼容和用户文档

## 交付

把仓库整理成可安装的 `@oh-my-dsh/mini-ptc` bundle，并用中英文说明准确描述模型直连、`tools.help` 发现、权限边界和兼容性限制。覆盖 R6。

## 执行步骤

1. 恢复 package name、repository、BSD-3-Clause、`0.5.0`、manifestVersion、Node/DSH engines 和准确 exports；`private` 保持未设置，不增加 `./invariant`/`invariants`。
2. 只把源码直接 import 和必须 injected service 放入 peers；Host 0.3.0-rc.1/Cordis 版本以安装版 manifest 为准。clean consumer 必须能解析 peers，不使用 `file:` 或 sibling checkout。
3. 检查 `lib`、`cordis.patch.yml`、locale、README、icon 的 pack entries；恢复旧 BSD icon 时保留许可证和来源，校验渲染、尺寸和 metadata。
4. 更新 README/README.zh.md：安装与选择 preset、PTC rows 的 parity 状态、初始 prompt 不含工具目录、首轮 `inspect(await tools.help({}))`、`inspect(await tools.help({ group }))` 的 group detail、程序调用、权限/sandbox 和 runtime/Node/DSH 兼容范围。明确完整 Agent profile 的有效 ToolStep parity 与实时调用仍未验证、help 不是安全边界，也不承诺 token 节省。
5. 替换模板样例测试，只保留 WP1 的代表 success path；把真实 profile、prompt 扫描、集合等价和 failure evidence 归入 WP4，不为了测试比例删除产品行为。

## 完成条件

- format/lint/type/test/build/pack 通过；pack 清单与 exports/files 和 bundle patch 一致。
- 中英文文档、Preset metadata、help API 和真实实现没有互相矛盾；所有旧版 `run`/timeout 配置迁移说明明确。
- 新增/保留测试和 fixture 计入 `T`，重算 unstable 测试比例并记录证据。
