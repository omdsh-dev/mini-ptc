# Source layout

- [index.ts](index.ts) exports the standalone Cordis plugin surface (`name`,
  `inject`, `Config`, and `apply`).
- [config.ts](config.ts) defines the empty Loader configuration; runtime policy
  stays Host-owned.
- [runtime.ts](runtime.ts) validates the TypeScript PTC runtime, mounts the
  official `PtcToolRegistry`, replaces Mini PTC prompt sections, and guards
  first discovery using successful Session-owned dispatch events.
- [groups.ts](groups.ts) classifies Host/MCP tool names into stable capability
  groups and supplies member-free descriptors.
- [help.ts](help.ts) groups definitions pinned to the current ToolStep, projects
  official schemas, renders program-only `tools.help` output, and enforces
  limits.
- [assets](assets/) contains the bundle icon and English/Chinese Host display
  metadata.
