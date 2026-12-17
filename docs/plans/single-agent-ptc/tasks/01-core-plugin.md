# WP1：单 root PTC 与 help

## 交付

实现 `@oh-my-dsh/mini-ptc` 的 function-plugin：用当前公开 `PtcToolRegistry` 提供唯一 `run_code` root，隐藏完整 PTC SDK，并提供 Zephyr 风格的 program-only `help`。覆盖 R2、R3、R4、R5、R7。

## 执行步骤

1. 在目标 Host peer 校验 `PtcToolRegistry.register/bindings/mountRoot`、`projectToolSchema`、`jsonSchemaToTs`、ToolGuidance 和 scope-local prompt API 的公开签名。类型依赖和返回值适配见 [SDK 契约](../design/contracts.md#typescript-sdk)。
2. 构造官方 root，注册 `help` definition，再 mount root；不创建旧版 `MiniPtcRegistry`，不创建自己的 nested pipeline。强校验 TypeScript language/program format、缺 runtime 和重复 root 的失败回滚。
3. 用当前 ToolStep 的绑定生成组目录和详情。实现按组的 `ToolsSdk` 声明渲染，按 [SDK 契约](../design/contracts.md#typescript-sdk) 处理字段、名称和返回类型。
4. 把 `help` 注册为 program-only definition，canonical output 为 `{ text: string }`；提供旧版裸 `help()` wrapper，但 wrapper 只转发到同一个 definition。不得从静态工具清单补参数，不得把 help 查询变成权限激活。
5. 在 Mini scope 用 SDK 骨架替换 `tools:sdk`，过滤具体工具 guidance，保留通用执行说明。首轮 transport guard 只接受一次无参 `help()`，成功后才记录本会话已发现。
6. 使用 Loader 验证当前 ToolStep 的组目录、组详情、nested call 与 dispose。捕获实际声明并按 [TypeScript 声明验收](../acceptance.md#typescript-声明验收) 检查，fixture 行计入现有测试比例。

## 完成条件

- 官方 root 的 direct `getAll()` 只有 `run_code`；所有 PTC host definitions 可在同一步 `bindings()` 中取得，help 不新增宿主权限。
- 初始 prompt 有空 `ToolsSdk`、通用 help signature 和所需 PTC runtime 类型，但没有 group 名、宿主工具名、工具成员、参数/返回 schema；scope 外 sibling Agent 的 prompt 不被过滤。
- 实际组详情通过 R7 的声明验收，Loader 路径留有对象返回及图片适配的对照证据。
- 首轮 guard、未知组、跨 ToolStep、直接调用、缺 runtime、重复 root、取消和 dispose 均有可复查结果；未验证项明确记录。
