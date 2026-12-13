# Plugin Template Contributor Notes

- Follow the [plugin workflow](.agents/skills/dsh-plugin-development/SKILL.md)
  to plan, scaffold, align, or ship a plugin. Read the relevant
  [contracts](docs/dsh-plugin-contracts.md) before changing its manifest,
  exports, lifecycle, display, or profile wiring.
- When retargeting the template for a newer DSH release, follow the
  [template upgrade skill](.agents/skills/dsh-plugin-template-upgrade/SKILL.md).
- Keep the sample host-only. Leave `private` unset; omit the `./invariant`
  export and `invariants` service dependency.
- Commit, push, tag, publish, or change remotes only with direct user authority.
