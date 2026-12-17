# Mini PTC real-profile evidence

The main files were produced on 2026-12-17 from the final local `@oh-my-dsh/mini-ptc@0.5.0` tarball (see `tarball-sha256.txt`). The later metadata-only `0.6.0` update is recorded separately in `0.6.0-verification.md`.

Environment: Windows; DSH `0.3.0-rc.1` CLI (`@deepseek-ai/dsh`) installed in a temporary directory; `DSH_HOME` pointed at a disposable Web profile; DSH Desktop bundled Node `v24.22.3`. No user profile was modified and no external model call was made.

- `presets.json`, `composition-inventory.json`: actual `ctx.agentPresets.list()` and `compositionInventory()` after the official CLI installed the tarball.
- `ptc-prompt.txt`, `mini-prompt.txt`: rendered initial model prompt for real Agents under each preset; `leak-scan.json` and `group-leak-scan.json` scan them with word boundaries against all 30 shipped bindings and all 9 discovered group keys.
- `ptc-names.json`, `mini-names.json`, `schema-comparison.json`: the 30 real binding names and per-tool normalized args/return TypeScript type comparison from the shipped SDK versus the generated Mini declarations.
- `help-directory-result.json`, `help-groups-result.json`: actual `run_code` results for `await help()` and each of the nine `help({ group })` queries, including tool descriptions and declarations.
- `real-sdk-fixture.ts`, `real-sdk-diagnostics.json`: strict TypeScript compile fixture built from the initial skeleton plus every declaration block captured from real help output; positive and deliberate negative calls compile with zero diagnostics.
- `real-read-result.json`, `image-result.json`: actual Node runtime nested `read` and `read_image` results. The image result contains one image block and prints attachmentId, width=1, height=1.
- `per-call-prompt.txt`, `real-profile5.log`: same real profile with an isolated `--patch` selecting the official `per-call` runtime (program format `function-body`); first program is `return await help()`, followed by group and read calls.
- `real-profile3.log`, `real-profile4.log`: scoped-repl comparison and image-adapter runs. The boot URL line containing a disposable login token was stripped from logs. Machine-specific temp paths in read/image logs were replaced with `<temp>`.
- `upgrade-evidence.json`, `real-profile-upgrade.log`: a separate disposable Web profile with real npm 0.4.0 installed first, then replaced by the final local 0.5.0 tarball; both composed config and post-upgrade runtime were checked.
- `tarball-sha256.txt`: SHA-256 of the local 0.5.0 tarball installed into the probe profiles.
- `0.6.0-verification.md`, `0.6.0-verification.json`, `0.6.0-probe.log`, `0.6.0-tarball-sha256.txt`: incremental metadata-only 0.6.0 update — package version `0.6.0`, `engines.dsh <=0.4.0`, gate results, and a fresh install/smoke run against the DSH 0.3.0-rc.1 baseline.

The temporary probe scripts are intentionally not part of the published package. The reusable development gates are recorded in [docs/verification.md](../../verification.md).
