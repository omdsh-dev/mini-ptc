# @oh-my-dsh/mini-ptc

A minimal programmatic-tool-calling agent preset for DeepSeek Harness 0.3.0-rc.1.

Instead of sending a generated TypeScript SDK that repeats every tool signature, mini-ptc sends one small transport tool (`run`) and a short introduction to a runtime `help()` function. The model writes a TypeScript program; `help()` reads the live tool registry through the host PTC runtime.

## What it changes

- **One model-facing tool.** The preset's root registry offers only `run`; every other registration stays a program binding.
- **Runtime discovery.** The program gets bare `help()`, `help("name")`, and `tools.<name>(args)`. Tool descriptions, parameters, and output schemas are formatted from the registry at call time; `run` itself is excluded because it is not a program binding.
- **Prompt memory.** An exact `help("name")` also pins that tool's full definition into the system prompt. After every successful compaction, the five most-used tools from the just-compacted segment are added to the prompt by default.
- **No generated SDK.** The root registry never offers `tools:sdk` or `tools:ptc-only`, and the waterfall removes per-tool `tool:*` and `mcp:*` guidance sections for this preset's agents.
- **One callable surface.** The root registry resolves only `run`, so a model-direct call to any other tool fails as `unknown tool` with `run` named as the directly callable entry. Nested calls dispatched by the program are unaffected.

## Requirements

- A DSH profile built from the Web/standard bundle. The preset references host packages such as `dsh-tool-fs`, `dsh-tool-web`, and `dsh-tool-bash`.
- `ctx.ptcRuntime`. The released `dsh-ptc-runtime-node` provider is mounted by the base bundle and must expose a `typescript` runtime whose program format is `function-body` (per-call mode) or `scoped-repl` (the default persistent mode).
- DSH 0.3.0-rc.1 (`engines.dsh: >=0.3.0-rc.1 <0.4.0`) and Node 24.22.3+ (24.x) or 26.13.1+.

## Install and activate

```sh
pnpm run build
pnpm pack --dry-run --json
dsh plugin --profile web add /absolute/path/to/oh-my-dsh-mini-ptc-0.4.0.tgz
```

Then open **Agent presets** in the Web GUI and choose **Mini PTC** for the session, or set it as the default. The shipped default remains `standard`.

## How it works

1. The preset mounts this plugin beside its tool rows. `apply` selects a scoped root tool registry that offers only the transport, registers the compact prompt section, and drops tool-guidance sections.
2. The registry's `get()`/`getAll()` are the only source of model-facing entries, so the model sees just the `run` schema; the system-prompt waterfall drops the `tools:*`, `tool:*`, and `mcp:*` guidance sections for this scope.
3. `run` builds a `tools` namespace from every visible tool plus a hidden `help` member. A prelude installed at the top of the program binds a bare `globalThis.help` to that member, so the model can write `await help()`.
4. Nested calls run through the registry's shared execution pipeline (`prepare`, `dispatch`, `complete`) with the enclosing transport call as `parent` (its token and host) and its model step pinned, so pre-execute policies, approvals, guards, timeouts, and result rendering stay on the native pipeline. Calls are serialized; an aborted program drains its queue before the tool settles.
5. The runtime receives `program = prelude + userCode`, the calling session's current directory and standing sandbox policy (when the host provides `workingDirectory`/`sandboxPolicy`), an abort signal, and a numeric budget. The transport reports the runtime's captured output text, the completion value, and the runtime sandbox fact.

### help() behavior

| Call | Response |
| --- | --- |
| `help()` | Every tool name available inside the program, one per line. |
| `help("name")` | Exact name match: full description, parameter JSON Schema, and output JSON Schema; also pins the definition into the system prompt. |
| `help("mispelled")` | Best fuzzy match (prefix, substring, token, subsequence, edit distance) as `name - full description`. |
| `help("nothing")` | The same name list returned by `help()`. |

Fuzzy results show the full, normalized description (never truncated); exact results keep the structured detail.

`help()` prints the response and returns it. Use `await help()` by itself for normal discovery; use `console.log(await help(...))` or return it when the program needs the text again.

The first program in each session must be exactly `return await help()` or `await help()` (an optional string name is allowed). Any other source is rejected before execution, and discovery is recorded only if that program succeeds. A failed first program leaves the requirement in place. Later programs may omit discovery.

### Prompt memory

The dynamic `mini-ptc:help` section carries an `## Included tool reference` block with full tool definitions. Two sources feed it:

- **Exact help pins.** `help("name")` pins that tool's definition for the rest of the session. Pins accumulate in call order and are deduplicated.
- **Post-compaction defaults.** On every successful `compaction/end`, the plugin ranks program tool calls recorded since the previous compaction and writes the top five into the same block. Counts then reset for the next segment; the featured set is replaced at each compaction while pins remain.

The section is assembled on the next model step. On routes advertising `systemPromptUpdate: 'in-history'` — the released DeepSeek adapter does — the changed prompt is appended in history, preserving the cached prefix instead of rewriting the head system node. A route without that capability rewrites the head instead.

Prompt state is per live session and held in memory; session disposal drops it, and a process restart loses pins and counts.

## Configuration

| Field | Default | Meaning |
| --- | --- | --- |
| `toolName` | `run` | The single directly callable transport name. `run_code` and `help` are rejected. |
| `timeoutMs` | `120000` | Default elapsed-time budget for one program. |
| `maxTimeoutMs` | `600000` | Deployment cap applied before the runtime budget. |

Change these in the preset row's `config`. The tool schema's optional `timeoutMs` argument overrides the default per call.

## Repository layout

```text
src/
  index.ts      Loader namespace: name, inject, Config, apply
  config.ts     Schemastery schema and direct-call defaults
  runtime.ts    Root registry selection, prompt section, waterfall, tool
  transport.ts  run tool, prelude, runtime lifecycle
  bindings.ts   tools namespace, hidden help member, serial dispatch
  help.ts       Help formatting, fuzzy matching, and source detection
  prompt.ts     Compact introduction plus included tool reference
  prompt-state.ts  Per-session help state, pins, and post-compaction top five
tests/
  help.test.ts         Catalog and matching rules
  plugin.test.ts       Loader shape and configuration
  prompt-state.test.ts First-help state, pins, counts, and featured ranking
  first-run.test.ts    First-program discovery and transactional commit
  integration.test.ts  Real Cordis, tool registry, prompt assembly, execution
  harness.ts           Shared mount with the fake PTC runtime
  fake-runtime.ts      In-process runtime used only by tests
```

## Development

```sh
pnpm install
pnpm run lint
pnpm test
pnpm run build
pnpm pack --dry-run --json
```

Tests mount the production plugin with the real `dsh-system-prompt` and `dsh-tools` services and scoped Cordis contexts. They use an in-process fake runtime so the suite is keyless and fast; the sandboxed `dsh-ptc-runtime-node` provider is the runtime this package targets in a deployed profile, not a test dependency.

On restricted hosts that block child-process pipes, run `vitest run --pool=threads`. Vite's Windows config bundler may also need its `net use` probe skipped; that workaround is environment-specific and is not part of this package.

## Known limitations

- **TypeScript only, two program formats.** The runtime must report `function-body` or `scoped-repl`; other formats are rejected at mount.
- **Nested calls are serialized.** `Promise.all` still works but does not overlap tool execution.
- **Nested calls are not replayed as session events.** Only the outer `run` result is recorded in model history; the registry still observes each nested call.
- **Tool guidance is removed.** The preset keeps `help()` descriptions and JSON Schemas as the tool documentation. The per-tool guidance sections owned by tool plugins are dropped for this scope.
- **Host packages are assumed.** The preset is not portable to a bare profile without the Web/standard tool packages.
- **No host patch.** `run_code` is reserved by `dsh-tools`, so the transport is named `run` by default; the plugin uses only public registry and system-prompt services.
- **Prompt memory is in-memory.** Pins and tool-count state live in the plugin process; a restart or session disposal loses them.
- **Root registry selection is scoped.** The preset installs its own root registry; after the plugin fiber unloads, that scope stays unavailable until a replacement registry mounts.
- **In-history updates depend on the route.** The prompt change is appended in history only when the prepared model route advertises `systemPromptUpdate: 'in-history'`; otherwise the head system node is rewritten.
- **Exact pins accumulate without a cap.** Pinning many tools grows the system prompt until the session ends; only the post-compaction top five is capped.

## License

BSD-3-Clause.
