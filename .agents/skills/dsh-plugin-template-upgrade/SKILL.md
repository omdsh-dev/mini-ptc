---
name: dsh-plugin-template-upgrade
description:
  Retarget this plugin template to a newer DSH release; use when changing
  `engines.dsh`, Host package pins, CI runtime or API guidance.
---

# Retarget the Plugin Template to a New DSH Release

1. **Choose exact versions.** Read `AGENTS.md` and the manifest. Honor a
   user-named target; otherwise choose the newest published `@deepseek-ai/dsh`
   version, including prereleases. Compare the published version list and tags,
   then confirm the target in package metadata and a matching source tag. The
   `latest` tag alone does not include prereleases. Record the exact current
   `engines.dsh` as the start; if it is a range or disagrees with history,
   resolve the old release from Git before choosing guides.
2. **Read the upgrade guides.** Load `dsh-doc` and its `references/upgrading.md`
   and `references/dsh-version.md`. Enumerate version directories from the
   starting release up to, but excluding, a published target. A `v<T>` directory
   describes changes after T. For an unreleased target checkout at `v<T>`, also
   inspect its `v<T>` guides. Read guide descriptions first; then read only
   guides whose surfaces match this template. Use `guide.zh.md` for a
   Chinese-speaking user. Report the guides applied and every skipped guide with
   the unaffected surface. When the installed guide index is absent, use the
   selected source checkout and name that source.
3. **Audit both consumers.** Treat shipped template code and future author
   instructions as separate upgrade surfaces. Inspect source imports, public
   exports, plugin config, `cordis.patch.yml`, bundle rows, host/client files,
   persisted data and scripts. Search all template skills, READMEs, contracts
   and snippets for affected package names, removed exports, changed fields,
   slots, event semantics and old examples. A feature absent from sample source
   can still make a skill stale; check both surfaces before marking a guide
   irrelevant.
4. **Compare package and workflow contracts.** Read the target release manifest
   and public declarations. Sync `engines.dsh`, peer and dev dependency pins,
   and workspace release-age exceptions to versions compatible with the target,
   including recent transitive Host packages. Compare Node and pnpm requirements
   with the target DSH root manifest and repository CI workflows; change those
   pins only when required. Check profile and patch wiring for renamed or
   removed packages. Preserve sample identity and the host-only contract.
5. **Update current usage.** Migrate affected source, tests, docs, examples and
   skills to the target API. Write what authors should do now, not a changelog
   of the migration. Keep shared policy in the existing contract and
   stage-specific actions in their skill. Remove old names and examples. Leave
   unrelated changes intact; do not commit, tag, publish or alter remotes
   without explicit authority.
6. **Regenerate and check.** Use the pnpm version pinned by this repo. Run
   `pnpm install --lockfile-only --no-frozen-lockfile`, then
   `pnpm install --lockfile-only --frozen-lockfile` to verify importer, peer and
   supply-chain policy agreement. Run requested repository checks from
   `package.json` and `.github/workflows/check.yml`; use the test and release
   skills for behavior or packed-consumer evidence when in scope. For edited
   skills, verify `skill()` loads the final file, links resolve, and Markdown
   formatting preserves fenced examples. Report any requested check not run and
   why.

**Done when:** the exact target and start are recorded; every applicable guide
is addressed across code and skills; pins, lockfile and CI match the target;
obsolete API guidance is absent; and requested checks have concrete results.
