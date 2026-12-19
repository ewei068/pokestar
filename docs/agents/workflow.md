# Agent workflow

Repository contracts and task instructions govern the work. Skills supply
procedures; installing a different provider does not replace Pokestar's rules.
Generic skills stay in the user's installation, while repository skills capture
Pokestar-specific behavior.

## Match effort to risk

The active agent coordinates the task. Keep ordinary planning internal and
continue through authorized implementation, verification and repair. Ask
together about consequential decisions that evidence cannot settle. Continue
independent work while waiting. Use the [parity checkpoint](../efforts/web-parity.md#resume-here)
for cross-session progress instead of starting a handoff workflow by default.

- **Routine** (copy, spacing, established controls). Inspect the change directly
  and run affected checks. Use one read-only pass in context if a built-in
  quick review is unavailable.
- **Standard feature** (another screen using an existing operation). Follow the
  nearest accepted example, exercise real user paths and failure states, and
  review once. Use an independent reviewer when a specific risk warrants it.
- **Consequential** (spending, permissions, cross-surface writes, uncertain
  retries). Use one independent implementation reviewer covering the reachable
  risks, plus realistic failure tests. For example, delay a write, leave the
  tab, open another and verify both the saved result and the replacement view.
  Request findings first. Repair accepted defects and rerun affected checks.

For Web Parity, match established Discord behavior on this for-fun bot.
Check the [technical debt log](../technical-debt.md) before treating an existing
gap as a new requirement. Record what you find and proceed with the feature
at the existing level of reliability. Raise severe inherited problems with the
maintainer before taking on a broader fix. Preserve the established
authorization boundaries and correct regressions introduced by the web change.

For unfamiliar disciplines identify the professional criteria and evidence
before building. Check a representative sample in context before repeating it.
Get a specialist check where a consequential question exceeds current expertise.
Report what could not be evaluated. Reserve separate plan review for decisions
expensive to reverse. Fold simplification into implementation. Use a full
pipeline only on request or when specific risks need the additional coverage.

## Design and implementation decisions

Keep [design review](../web-ui-style-guide.md#design-as-features-are-built)
for new UI. “Go ahead and implement” on a presented design authorizes that
design with the stated feedback. Continue through planning, implementation,
verification and repair. Ask about unresolved product choices or scope changes
only when they affect the outcome. Respect explicit plan-only requests.

Use plan-work for the assessment. Skip interactive ce-plan on implementation
requests because its handoff menu waits for input. Write the minimum useful
plan only if it helps a later session resume, coordinates workers or gives an
independent reviewer a decision to check. Prefer the checkpoint or an existing
issue when sufficient. Resolve technical findings and continue automatically.

## Choosing a model

Read the checkpoint and identify the next authorized action before routing.
Reassess when the work changes, e.g. from design exploration to implementation.
The active chat owns integration. Briefly announce significant delegations
with the role and reason. Give workers the checkout path, scope and expected
evidence. Avoid duplicate work when the current agent already fits.
Pending design feedback calls for restoring the study, not a new design agent.

Keep routine work in the current chat. When a separate worker already earns
its cost or an authorized successor is starting, select by the remaining task.
Use the project roles below where supported, or the corresponding model and
effort when explicit selection is available and allowed.

| Remaining task | Starting choice |
| --- | --- |
| Original UI composition, animation, VFX, sound direction or perceptual critique | [presentation_designer](../../.codex/agents/presentation_designer.toml) · GPT-6.3 Astra medium |
| Approved layout and CSS, existing API integration, ordinary tests, docs and bounded fixes | [feature_implementer](../../.codex/agents/feature_implementer.toml) · GPT-6.2 Sol medium |
| Shared writes, uncertain outcomes, cross-tab races, migration decisions or consequential implementation review | [engineering_specialist](../../.codex/agents/engineering_specialist.toml) · GPT-6.2 Sol high |

For work outside these examples, identify the expertise needed, plausible
failure and how to verify the result. Check relevant skills, current primary
sources and local constraints. Use a general worker with a scoped brief if no
role fits. Prefer Sol medium for known procedures, Sol high for difficult
analysis with testable outcomes, and Astra medium for open-ended synthesis
or perceptual judgment. Add a permanent role only for a recurring need.

For example, split monetization into product options, applicable platform
rules and payment implementation. Ask about the business decision before
committing to it. For defensive security, define the assets and trust
boundaries, check authoritative guidance and test the controls. Use an
independent check for consequential risks. Surface missing expertise or
evidence even when a stronger model is available.

For mixed work, give the implementer approved states, editable sources and
observable acceptance checks. Compare the result in the browser. Escalate a
specific unresolved design or architecture problem to Astra high only if
the first pass leaves costly ambiguity. Avoid spinning up a worker for a
trivial task, duplicating a review or switching chats just to change model.
If selection is unavailable, proceed with the current model. Keep the same
verification standard. These are starting preferences, not performance claims.

## Refreshing context

Keep the current chat while its working knowledge is valuable. At a verified
journey boundary, consider a fresh chat if most history is unrelated to the
next authorized task or stale assumptions keep resurfacing. A quota reset
alone is no reason to switch. Stay with pending feedback or an active repair.

When the user has explicitly requested automatic chat creation for the effort
and the host supports it, update the checkpoint first. Finish active writers.
Check the destination branch and commit before starting a new worktree.
Verify that it includes `AGENTS.md`, the expected `.codex/agents/` profiles
and the work to resume. A fork can have a different checkout from its parent.
When progress is uncommitted, use the existing checkout or stay in this chat.
Start one successor with the checkout path, branch, checkpoint, scope and next
action. Have it verify those before editing. Leave a pointer and stop working
in the old chat. A successor should make substantive progress before another
switch. Never retry an ambiguous launch without checking for an existing chat.

Otherwise continue here using the checkpoint and compact context. Do not
copy a whole transcript, create extra worktrees or move changes just to reset
context. Keep the maintainer focused on product decisions.

## Choose one workflow for the current stage

- Prefer CE for stages that benefit from a structured workflow. Select only
  the stages needed for the task.
- Use personal grilling when the user asks to stress-test a decision. Its
  explicit confirmation ends the interview before execution starts; this is
  not an extra approval step for unrelated CE work.
- Use codebase-design for deep-module vocabulary when designing interfaces.
  Use improve-codebase-architecture when the user requests its exploratory
  report and candidate-selection workflow, rather than adding a scan to every PR.
- Use Wayfinder when the user chooses a persistent map of unresolved decisions.
  Its issue operations are in [issue-tracker.md](issue-tracker.md). Hand settled
  decisions to a CE plan; keep a single owner for each stage.

Personal skills are optional and are not vendored here. Explicitly select an
older general review/debug/prototype skill if its behavior is desired; otherwise
prefer CE instead of running both against the same task.

## CE options when explicitly using CE review

The following controls were checked against the installed CE **3.31.1** on
2026-10-26. Recheck the plugin's supported arguments after upgrades.

- CE's quick/fast/light route uses
  the harness's built-in review when available; otherwise it falls back to CE's
  multi-agent route. It is not a guaranteed cheap mode on every host.
- Normal report-only review uses `depth:auto`: CE chooses lite, focused or full.
  `depth:full` forces full review; `depth:lite` is not a supported argument.
- `apply:local` (or an explicit apply request to the review itself) forces full
  review. For a routine edit, request findings first, then fix the accepted
  findings in the implementation workflow. This changes the workflow and does
  not provide CE's full verified-apply receipt.
- `mode:agent` changes serialization, not depth or reviewer selection.
- Prefer one review and one focused repair pass. Reopen investigation when a
  failing check or concrete unresolved defect warrants it. Separate speculative
  hardening and unrelated improvements from defects that block this change.
- Reuse verification for an unchanged tree. Rerun checks affected by subsequent
  edits; repeat broad checks when those edits or unresolved failures warrant it.

The tracked `.compound-engineering/config.yaml` disables the automatic standing
post-PR watch, optional PR concept teaching and explainer archival. Review depth
and cross-model selection retain CE's defaults. Personal checkout overrides
belong in `.compound-engineering/config.local.yaml`.

One optional setting, separate from the active repository defaults:

```yaml
# Optional personal override, not active repository configuration.
cross_model_review_mode: off
```

Cross-model `off` removes the automatic provider peer, while retaining local
reviewers and the local adversarial fallback. `auto_babysit: false` disables the
open-ended post-PR watch; it does not disable `lfg`'s bounded CI repair loop.
Teaching settings reduce PR explanation/archival work. None caps all review rounds
or tokens. Start with scoped work and measure before changing model/effort.

CE review artifacts under `/tmp/compound-engineering-<uid>/ce-code-review/`
include `metadata.json` and `stages.jsonl`: compare selected depth, reviewer count,
stage duration and peer activity. Token totals exist only when supplied by the
host; missing counts are not zero. A long stage is not by itself a token measure.

Keep always-loaded guidance short, inspect bounded source ranges, and retain
decisions at their existing source. Capture non-obvious reusable lessons in
`docs/solutions/` when they are not already explained by code, tests or contracts.
Plans use `docs/plans/`; CE's default artifact root is already appropriate here.

Sources: [CE review modes](https://github.com/EveryInc/compound-engineering-plugin/blob/main/skills/ce-code-review/references/modes-and-output.md),
[CE configuration](https://github.com/EveryInc/compound-engineering-plugin/blob/main/docs/guides/configuration.md),
and [OpenAI guidance on skills and prompts](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra).
