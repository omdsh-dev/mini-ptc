# WP3：包身份、兼容和用户文档

## 交付

把模板变成可安装的 `@oh-my-dsh/mini-ptc` bundle，并用中英文说明准确描述“工具与 PTC 相同、模型初始看不到工具、通过 help 获取参数”。覆盖 R6。

## 执行步骤

1. 恢复 package name、repository、BSD-3-Clause、`0.5.0`、manifestVersion、Node/DSH engines 和准确 exports；`private` 保持未设置，不增加 `./invariant`/`invariants`。
2. 只把源码直接 import 和必须 injected service 放入 peers；Host 0.3.0-rc.1/Cordis 版本以安装版 manifest 为准。clean consumer 必须能解析 peers，不使用 `file:` 或 sibling checkout。
3. 检查 `lib`、`cordis.patch.yml`、locale、README、icon 的 pack entries；恢复旧 BSD icon 时保留许可证和来源，校验渲染、尺寸和 metadata。
4. 更新 README/README.zh.md：安装与选择 preset、PTC 全工具集合等价、初始空 `ToolsSdk` 骨架、首轮 `help()`、`help({ group })` 的可合并工具方法签名、按 `tools.name(args)`/quoted-key 访问及 TS 声明与 runtime type-strip 的边界、平台 Shell、权限/sandbox、runtime/Node/DSH 兼容和 0.4.0 升级。明确 help 不是安全边界，不承诺 token 节省。
5. 替换模板样例测试，只保留 WP1 的代表 success path；把真实 profile、prompt 扫描、集合等价和 failure evidence 归入 WP4，不为了测试比例删除产品行为。

## 完成条件

- format/lint/type/test/build/pack 通过；pack 清单与 exports/files 和 bundle patch 一致。
- 中英文文档、Preset metadata、help API 和真实实现没有互相矛盾；所有旧版 `run`/timeout 配置迁移说明明确。
- 新增/保留测试和 fixture 计入 `T`，重算 unstable 测试比例并记录证据。
