# Test layout

[help.test.ts](help.test.ts) covers dynamic capability groups, schema output,
ToolStep-pinned help bindings, request validation, and output limits.

[runtime.test.ts](runtime.test.ts) exercises the first-program policy against
typed Session events, including failed, external, unrelated, and own successful
discovery dispatches.

[plugin.test.ts](plugin.test.ts) exercises the real Cordis Loader, direct-root
registration/disposal through `ctx.plugin()`, the shipped PTC/Mini `run_code`
ToolStep projection, and prompt isolation.

[harness.ts](harness.ts) mounts `ToolsService`, the real
`SessionProjectionRegistry`/`SystemPrompt`, and a deterministic PTC runtime.
[session-data.fixture.ts](session-data.fixture.ts) provides the real state
registry but refuses persistent Session open/create; the external guidance
sentinel exercises scope. `TestPtcRuntime` intentionally refuses to resolve or
execute programs; nested calls and the live profile are not simulated
end-to-end.

Follow the [test skill](../.agents/skills/dsh-plugin-test/SKILL.md) to choose
additional disposable-profile and artifact evidence.
