# @oh-my-dsh/mini-ptc

An optional **Mini PTC** agent preset for DeepSeek Harness. It offers the same
host tools as the shipped `ptc` preset while replacing the generated full SDK
with two-stage, typed runtime discovery.

English | [中文](README.zh.md)

## What it does

- **One direct entry.** An agent can call only `run_code` directly. Every tool
  in the shipped `ptc` preset remains available as a program binding inside
  `run_code`; no tool row is removed or narrowed.
- **A small initial prompt.** The model starts with an empty `ToolsSdk`
  interface, `tools: ToolsSdk`, `help(args?: { group?: string }): Promise<string>`,
  and the generic runtime/help instructions. It receives no host tool names,
  group names, parameters, output schemas, per-tool guidance, or full SDK.
- **Groups first.** The first program in a session must be exactly `await help()`
  (or `return await help()` in function-body format). It prints and returns the
  available groups, each with a short usage guideline. No tool member names are
  listed yet.
- **TypeScript on demand.** `await help({ group: "<group>" })` prints and
  returns that group's usage, current member descriptions, and declarations
  that extend the same `ToolsSdk`: `name(args: Args): Promise<Output>`.
  Required/optional fields and field documentation are included. Names that are
  not valid identifiers are quoted and called with bracket syntax.
- **Live bindings.** Group membership, signatures, and nested calls use the
  official PTC binding snapshot for the current Agent/ToolStep. `help` is
  read-only: it does not dispatch tools, request approval, or widen access.

```ts
// initial model-facing skeleton (abridged display; wording lives in the prompt)
declare global {
  interface ToolsSdk {}
  const tools: ToolsSdk;
  function help(args?: { group?: string }): Promise<string>;
}
```

## Requirements

- DSH versions up to `0.4.0` (`engines.dsh`: `<=0.4.0`) with the matching
  Web/standard bundle host packages. Recorded runtime verification used
  `0.3.0-rc.1`; the evidence does not include a `0.4.0` run.
- A TypeScript PTC runtime whose program format is `function-body` or
  `scoped-repl` (the rc.1 Node runtime's default persistent mode). Other
  formats are rejected at activation.
- Node `^24.22.3 || >=26.13.1`, and the official Web bundle's base services
  (`tools`, `systemPrompt`, `ptcRuntime`, and the standard preset plane).
- The preset rows reference the shipped host tool packages (for example the
  tool packages for files, commands, web, skills, delegation, documents and
  plugin management). A bare profile without those packages cannot use it.

## Install and choose the preset

Build and pack from this repository:

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm pack
```

Install the resulting local tarball into a Web profile, for example:

```sh
dsh plugin --profile web add /absolute/path/to/oh-my-dsh-mini-ptc-0.6.0.tgz
```

Use the Plugin Manager or the CLI with an isolated profile while evaluating it.
Then choose **Mini PTC** for a session (or set it as your default) in the Web
Agent Presets UI. `standard` remains the package default, and the shipped `ptc`
preset is not overridden.

## Using the runtime API

`help` and `tools` are available inside `run_code` programs:

```ts
// First program of the session: / return await help() also works in function-body.
await help()
```

The returned text lists groups only. Then load one group:

```ts
// The wrapped help prints the response and returns the text.
const details = await help({ group: "<group>" })
inspect(details) // display selected output; program return values are discarded by run_code
```

A group response includes the group's guidelines, current descriptions, and one
TypeScript block. For example, the shape is:

```ts
declare global {
  interface ToolsSdk {
    some_member(args: {
      /** Required input. */
      required: string;
      /** Optional input. */
      optional?: number;
    } & Record<string, JsonValue>): Promise<{
      ok: boolean;
    }>;
  }
}
```

The declarations are guidance for writing calls. The TypeScript runtime erases
type annotations and does not run `tsc` on your program; the host's argument
validation and nested pipeline still enforce actual rules. A returned value can
be an `Image`; `read_image` is declared as `Promise<Image>` and `cua` as
`Promise<Image | its schema output>`, matching the rc.1 runtime adaptation.

`await tools.<name>(args)` calls a program binding; use
`await tools["quoted-name"](args)` for names that are not identifiers. Failures
reject with `ToolCallError` (with `toolName`). Use `inspect(...values)` to show
selected values in the captured program output.

### First-program discovery

Each live Session's first program must be exactly `await help()` — or
`return await help()` in `function-body` format. A compound program, a group
query, or a tool call is rejected before the runtime starts. Discovery is
tracked in memory per Session only after the outer `run_code` result succeeds;
a failed first program therefore leaves the requirement in place. Reloading
the plugin or starting a new Agent/Session requires discovery again. Later
programs may call `help` again whenever they need an updated view.

### Reports and limits

`help()` returns only nonempty groups from the current bindings. Group
responses are capped (60,000 characters for a group, 20,000 for the catalog) and
say explicitly when descriptions or whole method declarations were omitted.
The exact group guidance and member descriptions shown are generated from the
live snapshot, not from a bundled catalog of tool schemas.

## Configuration

`Config` is the official `@deepseek-ai/dsh-tool-registry-ptc` call-limit schema.
It has two optional fields:

| Field | Default | Meaning |
| --- | --- | --- |
| `maxSubCallsPerMinute` | `1024` | Nested-call allowance per minute of the resolved runtime timeout. |
| `maxParallelSubCalls` | `10` | Maximum overlapping concurrency-safe nested calls; `1` is serial. |

Runtime timeouts, sandbox policy, approval, host selection, cancellation, and
retained state belong to the host runtime and official PTC registry. They are
not copied into this plugin.

## Upgrading to 0.6.0

0.6.0 updates the package version and the declared DSH range (`<=0.4.0`); its
runtime API is unchanged from 0.5.0. Remove the older tarball and install
0.6.0.

0.5.0 was a breaking release. The single entry is now the official `run_code`
and the discovery API changed from per-tool names to grouped
`await help()` / `await help({ group })`. If a Web profile override saved the
old 0.4.0 preset's `toolName`, `timeoutMs`, or `maxTimeoutMs` fields under
`preset-mini-ptc`, remove those overrides or reset that preset to the newly
bundled configuration before selecting Mini PTC again; those fields are no
longer plugin configuration.

## Design notes

- `PtcToolRegistry` owns the root, nested pipeline, concurrency, cancellation,
  approvals, result projection, and cleanup. This plugin does not implement a
  second registry or dispatcher.
- Prompt sections for official `tools:sdk`, `tools:ptc-only`, `tool:*` and
  `mcp:*` are hidden only for the Mini PTC scope. The bundled host-only guidance
  sections `context:file-reference`, `ui:deliverable-file-references` and
  `app:web-surface` are hidden there too, so neither host tool names nor tool
  group vocabulary appear before discovery. Execution constraints, policy,
  approval context and unrelated Agents remain unchanged.
- The default preset's host-tool composition is an exact copy of rc.1 shipped
  `ptc`; only preset identity/order/display copy and the PTC root row differ.
- Hiding names is presentation, not security. A model-direct call to a host
  tool fails because the root offers only `run_code`; program calls still
  traverse every official validation and policy stage.
- Discovery adds a round-trip and may increase context work. No token savings
  are promised or assumed.

## Development

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm run fmt:check
pnpm run lint
pnpm test
pnpm run build
pnpm pack --dry-run --json
```

`tests/` contains pure help/SDK tests, the real rc.1 `SystemPrompt` +
`ToolRuntime` + `PtcToolRegistry` composition tests with a small in-process
runtime double, and a baseline comparison against the rc.1 shipped PTC preset.
Declaration fixtures are compiled with the repository's TypeScript compiler.
See the [`reading`](docs/README.md) notes for the verification record.

## License

BSD-3-Clause. The original Mini PTC SVG icon is carried forward from the
same BSD-3-Clause project at commit `11d3dd2410161c3ac4829b20b1ec29647048a45c`.
