# Mini PTC

English | [中文](README.zh.md)

Mini PTC is a host-only Cordis plugin and optional Agent preset for DeepSeek Harness. It uses the official PTC root and runtime while keeping the model-facing root small: `run_code` is the only model-direct tool, and current capabilities are discovered inside TypeScript programs.

## How it works

- The `preset-mini-ptc` declaration copies the complete PTC provider and tool rows inspected in the shipped Web preset; `standard` remains the default preset. In an isolated DSH `0.3.0-rc.1` Base+Mini profile, a real Agent smoke confirmed that `ptc` and Mini expose the same single direct `run_code` ToolStep schema. Startup with the complete Web bundle has not been verified.
- Mini PTC mounts the official `PtcToolRegistry` and exposes only `run_code` directly. Host tools remain available to programs through the current Agent/ToolStep bindings.
- The first program in each Session must call and inspect the member-free directory: `inspect(await tools.help({}))`. It displays the currently available groups and a short use rule for each.
- Request an exact group ID shown in the directory, for example `inspect(await tools.help({ group: "fs" }))` when `fs` is listed to read the group guidance and current tool descriptions, parameter types, and output types. PTC discards program completion values, so explicitly inspect help results to display their host-rendered text.
- These examples work with both supported TypeScript formats (`function-body` and `scoped-repl`) without relying on a top-level `return` statement.

- Call a declared tool from a program with `await tools.<tool_name>(args)`. Calls continue through the official PTC nested-call pipeline.

`tools.help` is a program-only binding, not a second model-direct tool. It reads the definitions captured for the executing ToolStep, does not execute host tools, and does not grant or change permissions. Prompt filtering and the first-program guard are usability behavior, not a security boundary; Host policy, approval, guards, host selection, runtime, and sandbox remain authoritative.

## Host contract and lifecycle

The function plugin requires the Host `tools`, `systemPrompt`, and `ptcRuntime` services. It has an empty config schema and accepts only the TypeScript runtime with `function-body` or `scoped-repl` program formats. The official `PtcToolRegistry` owns the `run_code` root; `tools.help` is a program binding. Cordis fiber disposal owns and removes the root, help binding, prompt sections, and event handlers.

The first-program guard uses the Session's durable `tool/ptc-dispatch` events: only a successful help dispatch from an owned Session sequence satisfies discovery. It does not rely on process-local state and is a usability guard, not a security boundary.

## Install and choose the preset

Install the `@oh-my-dsh/mini-ptc` bundle into a compatible DSH profile, then explicitly select **Mini PTC** in the Agent preset picker. The bundle adds an optional preset; it does not replace `ptc` or change the default `standard` preset.

The package manifest targets DSH `0.3.0-rc.1` exactly and Node.js `^24.22.3 || >=26.13.1`. It is not declared compatible with other DSH releases. Although the patch was initially based on the locally installed rc2 bundle, it was also compared with the registry `@deepseek-ai/dsh-web-app@0.3.0-rc.1/presets/ptc.patch.yml`: after normalizing only preset metadata/order and replacing the official PTC root package, all 133 nonblank rows match. A scripts-disabled disposable rc1 profile also passed its peer check and tarball import. The isolated Base+Mini Agent smoke also confirmed direct ToolStep schema parity and exercised the help directory plus a returned group through model-issued nested calls. Startup with the complete Web bundle remains unverified. Review `engines` and peer dependencies in [package.json](package.json) before composing a profile.

## Develop and verify

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm run lint
pnpm run fmt:check
pnpm run build
pnpm pack --pack-destination ./artifacts
```

The tests use the real Cordis Loader, `ToolsService`, `SessionProjectionRegistry`, and `SystemPrompt` with a controlled PTC runtime. A test-only `SessionDataService` subclass supports state registration but refuses to create or open Sessions. Tests verify export shape, the single direct root entry, help formatting and ToolStep lookup, the durable first-discovery guard, prompt filtering, and fiber disposal. A scripts-disabled disposable rc1 profile additionally passed config composition, peer resolution, and tarball import; a production-tarball Cordis smoke checked root and prompt cleanup. The official `ToolStep.capture` also produced matching `run_code` projections (name, description, parameters, output schema, and bound-host mode) for shipped PTC and Mini. A separate headless Agent smoke with a fixed local adapter confirmed directory and group help in subsequent request history and clean Agent teardown. The complete Web bundle startup remains unverified.

This repository is licensed under BSD-3-Clause. It does not bundle a PTC runtime or duplicate DSH tool implementations; DSH APIs are declared as peers.
