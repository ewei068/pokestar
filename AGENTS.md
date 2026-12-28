# Pokestar

Pokestar has a Discord bot and a static React/TypeScript web battler. The Node
backend uses discord.js, MongoDB and JavaScript typed with JSDoc/checkJs.
The backend owns identity, battle rules and durable state; both surfaces use
the shared battle service.

## One checkout and one branch per batch

Use the primary checkout (first entry in `git worktree list`, normally
`~/projects/pokestar`). If launched elsewhere, read the primary checkout's
instructions and work there. Only use a separate worktree for a one-off
request from the maintainer. Keep chats and workers on the same branch,
coordinate writers and preserve unrelated edits.

The [active batch](docs/efforts/web-enhancements.md) owns the branch and
queue. On “continue”, check current direction, branch, status and GitHub
before picking up the next authorized action. Follow the
[ticket workflow](docs/agents/issue-tracker.md#batch-workflow) for each task.
Use the assigned issue or search and reuse/create one. Set In Progress when
starting. Commit scoped work referencing #N and push ready commits to the
batch branch. Set In Testing after the completed work is pushed. No per-task
branches or stacked PRs. Merge to main and deploy only on explicit instruction.

## Local web testing

For “start/restart the web app” or testing progress, use the checkout with
the requested feature. Run `npm run dev:web -- --check` there. If needed,
follow [desktop startup](web/README.md#local-development) and run
`npm run dev:web` in a persistent terminal. Recheck before handing off.
A working page alone is insufficient. A static design study has its own
server. Never substitute fixture login or a new trainer for real sign-in.
If Vite reports a missing optimized chunk or a stale dependency, follow the
[cache recovery steps](web/README.md#vite-cache-recovery) and verify
the page in a browser as well as with the launcher.

## Read for the task

- Web-battler planning, implementation, debugging or review: read
  [docs/efforts/web-battler.md](docs/efforts/web-battler.md) first for relevant
  milestones, accepted decisions, contracts and verification. Update it at
  meaningful milestones, keeping observed results separate from proposals.
- Browser UI, including navigation studies and prototypes: also read [web/AGENTS.md](web/AGENTS.md) for visual, copy and
  presentation ownership rules.
- Backend structure: [src/README.md](src/README.md). Engine/data changes:
  [src/battle/README.md](src/battle/README.md).
- Local setup and production operations: [runbook.md](runbook.md) and
  [web/README.md](web/README.md). Use environment templates to discover settings.

## Web parity scope

Reuse Discord behavior and save guarantees. Record inherited gaps in the
[technical debt log](docs/technical-debt.md) and keep parity work moving.
If an inherited problem makes the web journey unusable, causes serious player
harm, or threatens account integrity, bring the concrete impact and tradeoff
to the maintainer before expanding the task. Fix regressions introduced by the
web work within its scope.

## Verification

- `npm test`: backend Jest suites with mocked database access; a pass does not
  establish real MongoDB, OAuth, Discord or restart acceptance. Use
  `npm test -- <path>` for a focused check; run the full backend suite after
  engine or shared-service changes.
- `npm run typecheck`: backend checkJs, excluding `web/`. Preserve the existing
  diagnostic baseline and check for new errors, including errors at callers.
  Report remaining failures rather than describing filtered output as a pass.
- `npm run lint -- <files>`: backend ESLint on the files changed.
- `npm test --prefix web`: client tests.
- `npm run build --prefix web`: client TypeScript and production bundle checks.
  Run client tests/build after browser changes or shared browser/API contracts.
- Match verification to the change. For docs and skill moves, check references,
  examples and discovery; runtime tests are needed when runtime behavior changes.

## Boundaries and conventions

- Deact (`src/deact/`, `src/elements/`, `src/hooks/`, `src/modals/`) builds
  Discord UI. React in `web/` builds browser UI. `src/components/` is legacy.
- New moves, abilities, effects and held items belong in `src/battle/data/`.
  `src/config/battleConfig.js` retains legacy definitions. Edit configuration
  and enums when the task requires it.
- Preserve server authority, participant projections, revision checks and
  ordered events when changing battle flows. Follow the linked contracts for
  completion and Auto; rendering a result must not issue rewards again.
- New backend functions have precise JSDoc types; reuse shared typedefs.
- Keep existing import/export ordering and keep changes scoped to the task.
- Root `README.md` and `changelog.md` are player-facing. `design.md` records
  historical design, not the current implementation.

## Skills and work tracking

Keep design sign-off for new UI. Once implementation is authorized, plan
internally as useful and proceed through verification without asking for
plan approval. Write a plan only for future reference, delegation or an
independent check, unless explicitly requested. Avoid interactive planning
menus on implementation requests.

On “continue” and each change of stage, identify the next task first, then
apply the [model guidance](docs/agents/workflow.md#choosing-a-model) yourself.
For new visual studies, animation, VFX or sound design, delegate the creative
work to `presentation_designer` by default when available, unless already
using the recommended model and effort or working as the assigned designer.
Keep routine edits local. Delegate other bounded tasks when specialist
judgment, independent review or context savings justify the cost. Choose
the role and effort where supported, including for unfamiliar domains.
Ask the maintainer about product tradeoffs, not model selection.

Repository skills live in `.agents/skills/`; `.cursor/skills` is a compatibility
link to the same files. Read the matching skill for battle data, Jest helpers,
Deact, commands, Pokémon configuration or Discord verification.

Use the [risk-based workflow](docs/agents/workflow.md). Handle routine work
directly. Prefer Compound Engineering (CE) when a general workflow is useful.
Keep one owner per stage and reserve independent review for concrete risks.
Personal grilling, codebase-design, improve-codebase-architecture and Wayfinder
remain optional tools. Missing plugins do not prevent following the repository's
contracts directly.

project_tracker: github

Use GitHub Issues on `ewei068/pokestar`. Read
[issue conventions](docs/agents/issue-tracker.md) when creating, triaging or
working a ticket, and [domain guidance](docs/agents/domain.md) when naming
concepts or reconsidering recorded architecture decisions.
