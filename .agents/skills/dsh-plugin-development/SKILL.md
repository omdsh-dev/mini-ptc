---
name: dsh-plugin-development
description:
  Develop a standalone DSH plugin end to end; route each stage to its skill.
---

# Develop a Standalone DSH Plugin

Use the [plugin contracts](../../../docs/dsh-plugin-contracts.md) for shared
rules. Load each applicable skill before that stage; carry the plan, decisions,
and observed checks in task state rather than a temporary document.

| When                                          | Load                                                     | Move on when                                                           |
| --------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------- |
| Every new or changed plugin                   | [dsh-plugin-plan](../dsh-plugin-plan/SKILL.md)           | Target, behavior, compatibility, composition, and evidence are agreed. |
| Host implementation                           | [dsh-plugin-implement](../dsh-plugin-implement/SKILL.md) | Planned behavior, public contract, and ownership are implemented.      |
| Bundle or behavior dependent on a DSH profile | [dsh-plugin-compose](../dsh-plugin-compose/SKILL.md)     | The resolved row activates and disposes in the intended profile.       |
| Changed behavior or package surfaces          | [dsh-plugin-test](../dsh-plugin-test/SKILL.md)           | The required behavior and artifact checks pass.                        |
| Distribution readiness                        | [dsh-plugin-release](../dsh-plugin-release/SKILL.md)     | A clean consumer accepts the artifact through the intended channel.    |

Keep this host-only development suite in the repository so it can be discovered
from a fresh clone. Report the resulting plugin contract, exact checks run, and
anything unverified. Readiness is not publishing authority.
