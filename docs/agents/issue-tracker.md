# Issue tracker: GitHub

Use GitHub Issues on `ewei068/pokestar` through an available connector or the
authenticated `gh` CLI. Search all relevant issues before creating one; the
optional `agent` label must not restrict the default search.

## Batch workflow

Use the [current batch](../efforts/web-enhancements.md) in the primary checkout.
At the start of a new batch, branch once from updated `origin/main`, record
the new branch and label in the checkpoint and update the active batch links.
Use that branch for the whole batch. No automatic worktrees or per-issue PRs.

1. For assigned work read the issue. Otherwise search open and closed issues
   by symptom and outcome. Reuse a matching open issue or create a scoped
   ticket if absent. Link distinct regressions to related prior work.
   Apply the batch label, add to Project 3 and set Priority. Queued work is
   **Todo**. Keep issues outside the batch out of its label.
2. Run `node scripts/dev/ticket.mjs start 267` (substitute the issue number)
   before starting. **In Progress** includes investigation, design feedback,
   work in progress and partial pushes. Record unresolved blockers.
3. Validate, review the staged diff and commit just the task with a reference
   such as `Refs #267`. Push ready commits to the shared branch. Do not use
   auto-closing keywords for partial work or force-push over someone else.
4. Once the issue's deliverable is ready to test and pushed, run
   `node scripts/dev/ticket.mjs testing 267`. The helper checks remote HEAD,
   the commit reference and the resulting Project status. Verify scope yourself.
   Keep the ticket open **In Testing**. A failed test returns it to In Progress.
5. At the authorized batch merge, verify inclusion in main, reconcile completed
   tickets with the merge and evidence, then mark Done and close them. Leave
   unfinished work open. Track deployment separately.

The helper uses authenticated `gh` with project access. If it fails, inspect
the issue and Project, correct any missing update and verify by read-back.
Status changes are agent actions. Pushing by itself does not update the board.

## Ticket contract

Each actionable ticket states the outcome/problem, current evidence, scope,
acceptance criteria, dependencies and verification. Link maintained plans and
contracts instead of maintaining a second copy of their full specification.
Use [triage labels](triage-labels.md) when they help identify the next action.
Compound Engineering does not require a special label taxonomy.

The [Pokestar Project](https://github.com/users/ewei068/projects/3) provides the
[Open issues table](https://github.com/users/ewei068/projects/3/views/2), filtered
to `repo:ewei068/pokestar is:issue is:open` and sorted by **Priority** ascending.
It displays Title, Assignees, Labels and Priority. Add `label:bug` or another
label to the view's filter to narrow the queue; preserve the base repository,
issue and open-state filters when saving a shared view.

Use [the priority rubric](prioritization.md) when triaging or selecting work.
Keep untriaged issues visible. Readiness labels and assignment remain separate
from priority. A saved view filters items already in the Project, so existing
issues need an initial import and future issues need auto-add enabled. GitHub's
built-in auto-add workflow should target `ewei068/pokestar` with `is:issue is:open`;
it does not backfill existing issues. Linking a repository alone does not add
its issues. When creating or reopening work, verify that it appears in the queue.

- Read: `gh issue view <number> --json number,title,body,labels,comments`.
- Search: `gh issue list --state all --search "<topic>"`.
- Create: `gh issue create --title "<title>" --body-file <markdown-file>`.
- Resolve: link the implementation and verification, then close as completed.
- Retire stale or declined work as not planned, with the reason recorded.

The maintainer authorizes tickets and Project updates for assigned batch work
and pushes of ready batch commits. Other external actions retain their own scope.
PRs are implementation/review artifacts; ordinary backlog triage concerns issues.

## Wayfinding operations

Use this optional path only when the user chooses Wayfinder for an effort whose
unresolved decisions span sessions. A map tracks decisions; ordinary execution
tickets do not need this protocol.

- **Map:** one issue labelled `wayfinder:map`. Its Notes identify the destination
  and the selected workflow; Decisions-so-far links to resolved child decisions.
- **Child:** a native GitHub sub-issue of the map. Use `wayfinder:research`,
  `wayfinder:prototype`, `wayfinder:grilling` or `wayfinder:task` for its type.
  Create missing labels only when starting an authorized map. `task` means
  direct resolution of a decision unless the map explicitly includes execution.
- **Parent link:** use GitHub's sub-issue UI/API. The REST operation is
  `POST /repos/{owner}/{repo}/issues/{parent}/sub_issues`, with the child's
  numeric database ID as `sub_issue_id`. If unavailable, maintain a parent task
  list and a `Part of #<parent>` line on each child.
- **Blocking:** use native issue dependencies. Add a blocker with
  `POST /repos/{owner}/{repo}/issues/{child}/dependencies/blocked_by`, passing
  the blocker's database ID as `issue_id`. If unavailable, use `Blocked by: #N`
  lines. A ticket is unblocked when all blockers are closed.
- **Frontier:** read the map's open children in map order; exclude assigned
  children and those with open blockers. Claim the first eligible child by
  assigning the driving developer before changing its resolution.
- **Resolve:** record the answer in a comment, close the child, and add a brief
  linked context pointer to Decisions-so-far. Use titles as the visible links.

When decisions are settled, hand the map's results to CE planning or execution.
Keep the decision in its child ticket and link it from any implementation plan.
