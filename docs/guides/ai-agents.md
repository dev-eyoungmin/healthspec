# Using HealthSpec with AI coding agents

Coding agents know the older single-platform libraries far better than this one. Left alone, they write
HealthKit identifiers instead of type ids, convert units that are already canonical, or treat iOS's `'unknown'`
read permission as a bug. HealthSpec ships two things that prevent that: an agent skill and `llms.txt`.

## The agent skill

`@healthspec/expo` includes an [Agent Skill](https://github.com/dev-eyoungmin/healthspec/tree/main/skills/healthspec):
a `SKILL.md` with the rules, setup and an example for each operation, and `types.md` with every type id, its value
fields, units, and which platforms read and write it. An agent loads it when the task involves health data.

The copy in `node_modules` always matches the installed version. Copy it into the project once, and again after
upgrading:

```sh
mkdir -p .claude/skills
cp -R node_modules/@healthspec/expo/skills/healthspec .claude/skills/
```

Commit `.claude/skills/healthspec` so everyone on the project, and agents in CI, get it.

- **Claude Code** loads skills from `.claude/skills/` in the project, or `~/.claude/skills/` for every project.
- **Other agents that read `SKILL.md` folders** — copy the same folder into their skills directory.
- **Agents with only a rules file** (`AGENTS.md`, `CLAUDE.md`, editor rules) — add a line pointing at it:
  `For health data, follow .claude/skills/healthspec/SKILL.md; type ids are in its types.md.`

### What it covers

- The rules agents get wrong most often: type ids, the config plugin, canonical units, iOS read permission,
  support checks instead of `Platform.OS`, mock data in Expo Go, error codes.
- Setup: install, plugin options (including `privacyPolicyUrl`), prebuild, `doctor`.
- Permissions, reading, aggregating, writing and deleting, incremental sync, background delivery, hooks, errors
  and tests — one compact example each.
- Platform extras and `readRaw` for HealthKit identifiers the spec does not model.

Every code example in the skill is typechecked against the library in CI, and every type id it names is checked
against the specification, so the skill cannot drift from the API it describes. `types.md` is generated from the
specification.

## llms.txt

The documentation site publishes [`llms.txt`](https://dev-eyoungmin.github.io/healthspec/llms.txt): a short
description of the library and a link to every guide, for agents that browse documentation rather than load
skills. Give an agent that URL when it needs more than the skill holds.

## Checking an agent's work

Whatever wrote the code, `npx @healthspec/cli doctor` checks the generated native projects, and the
[testing guide](testing.md) shows how to run the screen against `MockProvider` — denied permissions, a platform
that lacks the type, an expired cursor — without a device.
