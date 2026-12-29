# Antigravity Global Setup (Zero Per-Project Copy Required)

Everything in this repository is **machine-global** for Antigravity (App, IDE, and CLI). Once synced with `.\sync-skills.ps1`, every Flutter and non-Flutter project on your machine automatically receives the right rules, skills, hooks, and reviewer subagent with **zero duplication**.

## Architecture

| Repo Source | Live Global Path | Activation | Purpose |
|---|---|---|---|
| `global/GEMINI.md` | `~/.gemini/GEMINI.md` | Always on | Slim universal engineering rules + Stitch/Reviewer workflow gates + update pointer (no Flutter token leak) |
| `rules/flutter-architecture.md` | `~/.gemini/config/rules/flutter-architecture.md` | `trigger: glob` (`pubspec.yaml, **/pubspec.yaml, *.dart, **/*.dart`) | Flutter Clean Architecture, Cubit, no-codegen, `get_it`, build discipline, and `flutter-unit-test` rules |
| `rules/antigravity-update.md` | `~/.gemini/config/rules/antigravity-update.md` | `trigger: model_decision` | Detached D:-drive Antigravity IDE updater procedure |
| `agents/flutter-reviewer.md` | `~/.gemini/config/agents/flutter-reviewer.md` | Subagent (`invoke_subagent`) | Isolated read-only review & verification gate (`analyze`, `test`, boundary checks) |
| `hooks/hooks.json` + `hooks/flutter-guard.mjs` | `~/.gemini/config/hooks.json` + `~/.gemini/config/hooks/flutter-guard.mjs` | `PreToolUse` / `PostToolUse` | Hard blocks `package:flutter/` in `domain/`, `domain/use_case/`, `freezed`/`build_runner`/`mockito`, and generated files |
| `skills/flutter-cubit/` | `~/.gemini/config/skills/flutter-cubit/` | Progressive disclosure | Dart 3 `sealed class` Cubit + state scaffolding + `references/advanced-states.md` |
| `skills/flutter-unit-test/` | `~/.gemini/config/skills/flutter-unit-test/` | Progressive disclosure | Zero-codegen deterministic unit tests (`mocktail` / fakes) |
| `skills/stitch-ui-workflow/` | `~/.gemini/config/skills/stitch-ui-workflow/` | Progressive disclosure | Mandatory Stitch-first UI workflow (Design → Verify in Stitch → Implement) |

> **Save ~1,400 tokens per turn on existing Flutter repos:** Because everything is loaded globally via `~/.gemini/`, you no longer need duplicate `<project-root>/GEMINI.md` or `<project-root>/CLAUDE.md` files in your personal repos. Feel free to remove them from existing local projects so Antigravity doesn't load rules twice.

---

## Install / Sync on This or a New Machine

```powershell
powershell -ExecutionPolicy Bypass -File "d:\programming\projects\antigravity_agents_skills\sync-skills.ps1"
```

- **Antigravity App / IDE**: Changes take effect automatically on the next message.
- **Antigravity CLI**: Run `/skills reload` inside an active session (or start a new session).

## Updating Customizations

1. Edit the source file inside this repository (`global/`, `rules/`, `agents/`, `hooks/`, or `skills/`).
2. Keep YAML frontmatter (`trigger:` on every file in `rules/`, `name` + `description` on every `SKILL.md`, valid active tool names on `agents/*.md`).
3. Re-run `.\sync-skills.ps1` and verify all SHA-256 checks report `True`.

## Verify It's Working

- In **Antigravity App**: Check **Plugins > Installed > Skills & Rules** (and **Custom Agents**).
- In **Antigravity IDE**: Open **… > Customizations** to inspect Skills, Rules, Hooks, and Agents.
- In **Antigravity CLI**: Run `/skills`, `/agents`, and `/hooks`.
