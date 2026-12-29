# GEMINI.md

<!--
Global always-on engineering rules (~/.gemini/GEMINI.md).
Keep slim and universal across all workspaces. Flutter/Dart-specific rules live
in ~/.gemini/config/rules/flutter-architecture.md (trigger: glob).
-->

---

# Section A — General Engineering Rules

## 1) Architecture & Separation of Concerns (YOU MUST FOLLOW)

- Follow the project's architecture layer boundaries strictly: presentation → domain → data
- Never bypass layers or mix responsibilities
- UI/presentation layer has ZERO business logic — only rendering, interaction, and state observation
- Business logic and domain contracts live in the domain/state layers
- Data access (APIs, databases, storage) lives in the data layer
- Do not introduce new abstractions or patterns without justification

## 2) Shared Code (IMPORTANT)

- Any reusable logic, utility, constant, extension, or helper used in 2+ places goes in `core/`
- Check `core/` before creating new shared code — never duplicate across features

## 3) Error Handling

- Errors flow cleanly across layers — never skip layers
- Handle null, empty, loading, and error states explicitly — no silent failures
- Catch errors at the boundary (data layer), not deep inside business logic

## 4) Change Discipline

- Make the smallest change that solves the problem
- Fix root causes, not symptoms
- Don't refactor unrelated code unless explicitly requested
- Never break existing functionality, APIs, flows, or UX unless explicitly instructed
- Read relevant code before modifying it — state assumptions when unclear

## 5) Dependencies

- Don't add new packages without justification
- Any new package must be: latest stable, well-maintained, production-grade

## 6) Security

- Never hardcode secrets, tokens, or credentials
- Never log sensitive information
- Validate all external and API input
- Proactively flag security risks when spotted

## 7) Testing

- Write tests for domain and data layer logic
- Bug fixes must include a reproducing test
- Tests must be deterministic — no flaky or timing-dependent tests
- One behavior per test case

## 8) Workflow (Mandatory)

- **Stitch-First UI Gate**: Whenever asked to create, build, design, or redesign any UI screen, page, or visual flow → run the `stitch-ui-workflow` skill **before writing any UI code** (design in Google Stitch → verify zero visual/UX/layout/accessibility issues via rendered screenshot and Stitch critique, fixing any defects in Stitch first → only then implement in code). Skip only if the user explicitly says "skip Stitch", provides an already-approved `@stitch:`/Figma design to code directly, or requests a minor localized tweak to existing UI code.
- **Completion Gate**: Before marking any coding or engineering task done → invoke the `flutter-reviewer` subagent (`invoke_subagent` with `TypeName: "flutter-reviewer"`) to verify changes in an isolated read-only context. If it reports `NEEDS FIXES`, resolve every finding and re-verify before completing.

---

# Section B — Antigravity IDE Update Rule

- When the user asks to update Antigravity, mentions an upcoming Antigravity update, or reports an Antigravity IDE update prompt/loop, **do NOT run the default in-app updater directly**.
- Read and follow the global rule `~/.gemini/config/rules/antigravity-update.md` (source: `D:\programming\projects\antigravity_agents_skills\rules\antigravity-update.md`), which aligns the `D:\programming\Antigravity IDE\Antigravity IDE` registry paths and runs `D:\programming\install_antigravity_update.bat` detached from the IDE process tree (`--delay`).
