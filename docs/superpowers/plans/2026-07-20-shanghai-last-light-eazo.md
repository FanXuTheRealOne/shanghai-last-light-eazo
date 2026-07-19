# Shanghai Last Light Eazo Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the current Shanghai Last Light game unchanged inside the official Eazo Creator Next.js template, mobile-safe and ready in a new public GitHub repository.

**Architecture:** Scaffold a fresh official Eazo app, preserve the platform layout/providers, and copy the current game into focused feature/component modules. Contract tests guard exact runtime constants and source behaviors while Eazo-specific tests guard platform integration, literal control IDs, branding, localization and safe areas.

**Tech Stack:** Bun, Next.js App Router, React 19, TypeScript, Three.js 0.185.x, Tailwind 4, Eazo SDK, Node test runner.

## Global Constraints

- The original dirty repository is read-only during migration.
- Default Chinese visuals, game state, camera, movement, collision, animation, audio and controls must not drift.
- Use `max(56px, env(safe-area-inset-top, 0px))` for the mobile-safe top edge.
- Keep official EazoProvider, locale shell and user sync; enable no unused capabilities.
- Every visible interactive element must carry a literal mapped `data-control-id`.
- The final remote is a new public GitHub repository with `main` matching local HEAD.

---

### Task 1: Official scaffold and migration contract

**Files:** Create official template tree, copy `product-spec.json`, `design/*`, and docs; append generated contract to `AGENTS.md`.

**Interfaces:** Consumes official scaffold script. Produces a clean Eazo repository with stable contracts.

- [ ] Scaffold `shanghai-last-light` from the official template and read `AGENTS.md`, `package.json`, `.env.example`, `src/app/layout.tsx` completely.
- [ ] Copy the approved artifacts and record the official starter commit in `factory-run.json`.
- [ ] Append an AGENTS contract that forbids controls outside the interaction map and requires verifier/review gates.
- [ ] Create a local task checkpoint after task-scope verification; do not publish or declare complete until all later migration tests pass.

### Task 2: RED migration tests

**Files:** Create `tests/eazo-migration.test.mjs`; migrate source behavior tests under `tests/`.

**Interfaces:** Tests read target files and import pure game modules.

- [ ] Write assertions for official Eazo layout, `EazoProvider`, bilingual locale files, branding, every literal control ID and `--safe-top: max(56px, env(safe-area-inset-top, 0px))`.
- [ ] Copy current rule/scene/runtime tests with target paths changed from `app/game` to `src/components/game`.
- [ ] Run `bun test tests` and verify failures are caused by missing migrated source and controls.

### Task 3: GREEN game migration

**Files:** Create `src/components/game/{game-data,game-state,gameplay-rules,runtime-rules}.mjs`, `scene-builders.js`, `shanghai-game.jsx`; modify `src/components/home/home-page.tsx` and `src/app/globals.css`.

**Interfaces:** `ShanghaiGame` imports the colocated rules/builders without changing the source runtime dependency graph; HomePage renders only `ShanghaiGame`.

- [ ] Add the pure modules and scene builder byte-for-byte from the current source working tree except import paths.
- [ ] Add the client game component with existing handlers/constants unchanged.
- [ ] Add literal IDs from `design/interaction-map.json` directly to canvas, buttons and touch zones.
- [ ] Add language toggle state/copy without resetting gameplay; keep Chinese default.
- [ ] Add static Made with Eazo plaque and safe-area CSS variables/offsets without changing canvas/camera numbers.
- [ ] Run `bun test tests` until all migration and source behavior tests pass.

### Task 4: Platform and release verification

**Files:** Update `factory-run.json`, create review artifacts and visual QA captures.

**Interfaces:** Uses official Eazo verifier/preview and a fresh independent review context.

- [ ] Run `bun run lint`, `bun run build`, and `verify-app.sh` with zero blocking findings.
- [ ] Start the official preview and inspect desktop/mobile loading, play, clue, map, dialogue, ending and restart states.
- [ ] Run a fresh Eazo reviewer, validate its JSON, repair at most one bounded review cycle, then rerun verification.
- [ ] Scan tracked files for secrets and local `.env`/`.vercel` state.

### Task 5: GitHub public release

**Files:** Git metadata only.

**Interfaces:** Local `main` is pushed to a new public repository under the authenticated GitHub account.

- [ ] Commit the verified app with a terse migration message.
- [ ] Create an unused public repository name and push `main` with tracking.
- [ ] Compare local HEAD, `git ls-remote`, and GitHub API commit SHA; verify the public repository returns HTTP 200.
