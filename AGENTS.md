# Mini PTC Contributor Notes

- Follow the [plugin workflow](.agents/skills/dsh-plugin-development/SKILL.md)
  for planning, host implementation, composition, tests, and release
  readiness. Read the relevant [contracts](docs/dsh-plugin-contracts.md) before
  changing the manifest, exports, lifecycle, display, or profile wiring.
- Mini PTC is a host-only Node-side plugin. Leave `private` unset; omit the
  `./invariant` export and `invariants` service dependency.
- Before changing behavior, read the approved plan and the
  [verification record](docs/verification.md).
- Commit, push, tag, publish, or change remotes only with direct user authority.
