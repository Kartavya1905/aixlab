# Project state (updated 2026-12-22)

- Everything lives in this repository; tools stay in the ignored `.tools` folder.
- **Milestone 0: COMPLETE** (evidence: `docs/evidence/m0/`). 
- Deadline: Codegeist closes 2026-12-22 12:00 pm PT. Owner decision: ignore the time limit, do what is best for the project.

## Milestone 0
- [x] Tools verified (see SETUP.md)
- [x] Reference cloned at `5bddc12` (2026-12-03); build passes; 64/64 unit tests; 6/6 script test files
- [x] Chrome: Devpost registered; Atlassian developer console signed in, no apps yet
- [x] `forge login`; demo site https://one-atlas-h6f1t.atlassian.net (active, expires 2027-03-22)
- [x] Jira and Confluence load with seeded data; Rovo button present (chat not exercised yet)
- [x] Developer Space AIxLab (`cf78aec4-050d-4176-a885-a4efd526bcba`); owner approved the terms 2026-12-22
- [x] Reference registered, deployed, installed; unsigned request refused (401), Jira's signed requests accepted
- [x] Live in Jira: assignment, streaming, input-required and replies, completion, cancellation. App uninstalled afterwards.

## Finding that shapes Milestone 8
On a reply to a paused task Jira calls GetTask, then SendStreamingMessage, and shows the **GetTask (old) state**. The resumed stream's result and the "Finished" badge appear only on the next message (seen on TD-1 and TD-2). An uninterrupted run updates correctly (TD-3).
Consequence: approvals must also work in AIxLab's own Jira panel, and the durable state there is the source of truth. Test polling mode (`streaming: false`) in Milestone 8.

## Verified facts
- Demo site: free, 90 days, one active per account; install with `forge install --demo-site`.
- Judging needs a Forge installation link, a public YouTube video under 5 minutes, and setup instructions.
- One grand prize plus one bonus prize at most per submission.
- Reference `rovo:agentConnector`: A2A 1.0 over JSON-RPC, `productContexts: [jira]`, runtime `nodejs24.x`.

- Forge pricing (page dated 2026-11-17), free per app per month: functions 200k GB-s, KVS 0.1 GB read + 0.1 GB write, SQL 1 compute hour/100k requests/730 GB-h, logs 1 GB. **Forge LLM and Containers have no free allowance.** Rovo agent credits are paid by the customer site, not the developer.
- Design consequence: use Rovo for language reasoning; do not use Forge LLM or Containers.

## Constraints
- Zero budget: free or local resources only.
- Port 3000 (used by the reference remote) may be taken by another local project; check before starting.
- Always call Forge through `scripts/env.sh` (Git Bash) or `scripts/forge.cmd`: bare `forge` in Git Bash deletes the saved login (whoami.exe mismatch).

## Milestone 1: COMPLETE
- App AIxLab `ed88260e-efd1-49be-9c8c-72747f74b035`, development environment, installed on the demo site's Jira. Eligible for Runs on Atlassian.
- Live on TD-2: panel loads, draft created from the work item and its real link, still there after reload. Evidence: `docs/evidence/m1/`.
- 10 tests, type check, UI build and `forge lint` pass.
- Work from `apps/forge`: `source ../../scripts/env.sh && npm run build && npm test && forge deploy -e development --non-interactive`.
- For later: `rovo:mcp` apps need `app.rovo` metadata from 2027-01-05; agent connector push notifications make Jira call GetTask, a likely fix for the stale-reply finding.

## Milestone 2: COMPLETE
- Deployed to development as 2.1.0; all entity indexes ACTIVE.
- Live on TD-2: the Milestone 1 draft migrated, an objective saved, and a stale save from a second tab was rejected (`CONDITIONAL_CHECK_FAILED` in the log). Evidence: `docs/evidence/m2/`.
- 17 tests pass: restart, simultaneous start, retry, stale edit, invalid data, all-or-nothing writes, access, migration.
- Not tested live: a user without edit permission, and a second site. The `installation`, `experiment`, `finding` and `agent-task` entities are defined but nothing writes them yet.

## Milestone 3: COMPLETE
- Owner approved four read scopes on 2026-12-22; version 3.0.0 is installed on the demo site's Jira and Confluence.
- Live on TD-4: Jira links, similar Jira items, a linked Confluence page and Teamwork Graph related work. TD-6 came from both Jira and the graph and shows once with both reasons. Evidence: `docs/evidence/m3/`.
- Evidence titles are never stored; each viewer loads them with their own permissions. TD-2 upgraded from schema 1 to 2 live.
- `shareable()` strips graph-only evidence; the remote agent (Milestone 8) must use it.
- Goals through the graph: tested with fakes only. The site's "Atlassian Home for Jira Cloud" app is disabled, so no work item can be linked to a goal. PENDING owner decision to enable it. Test goal: GCJQEMPD-34.
- Test data created (all labelled): TD-4, TD-5, TD-6, Confluence page 3047425 in the M0003 space, goal GCJQEMPD-34.
- When a graph scope is withheld the API returns fewer rows, not an error, so "Nothing found" can also mean "not granted".

## Milestone 4: COMPLETE
- Version 3.1.0. Live on TD-4: the Rovo agent read the evidence, suggested an objective, three actions and two competing explanations citing the real Confluence page, and the panel showed it for review. Evidence: `docs/evidence/m4/`.
- A suggestion is rejected with reasons if it breaks the schema, repeats itself, contains numbers of its own (unknown fields), or cites evidence the user cannot open.
- Nothing is used until a person confirms. Manual entry works without Rovo.
- Rovo asks the person to approve the save, so there are two confirmations. That is Rovo's behaviour for UPDATE actions.
- Not tested live: a rejected suggestion being repaired by the model (covered by unit tests only).

## Milestone 5: COMPLETE
- Version 3.2.0. Live on TD-4 with the specified example's numbers (mirrored): best option averages 68, 40% chance the answer changes the choice, finding out is worth at most 28 points. Evidence: `docs/evidence/m5/`. The numbers were typed in as test data.
- 39 tests: the specified EVSI example (68, 79.2, 11.2, 4.2), hand-checked analysis cases, and 500 seeded random decisions checked against three laws (information never hurts, never beats perfect information, beliefs average back to the prior).
- All inputs are labelled as team estimates. Sensitivity shows which belief or score would change the choice.
- Edits keep numbers only where the wording they were given for is unchanged.

## Milestone 6: COMPLETE
- Version 3.3.0. Live on TD-4: Rovo suggested three tests of different kinds without inventing numbers. With test estimates 30%/80% and costs 5+1+1, AIxLab recommended the interviews, worth 4.2 points net. With cost 30 it said "Act now", because 11.2 points gained cost 32. Evidence: `docs/evidence/m6/`.
- Five kinds of test, each with a fixed statement of what it can and cannot show. Only a controlled test claims cause and effect.
- Estimates carry a fingerprint of the explanations they were given for. If those change, the old numbers stop being used.
- 45 tests, types, build and lint pass.

## Milestone 7: COMPLETE
- Version 3.4.0. Three views: Decision, Experiment, Learning. The Decision view opens with one answer, the question that could change it, and one main button. Numbers are behind "Explain the numbers". Live on TD-4. Evidence: `docs/evidence/m7/`.
- Checked in Chrome with a local preview that runs the real handlers over in-memory storage (`npm run preview:local`): light, dark, 320px wide, loading, load failure, no edit permission. Tabs work with arrow, Home and End keys, every field has a label, and nothing scrolls sideways.
- Dark mode was checked with Atlassian's real theme in the preview, not inside Jira. No screen reader was used.

## Milestone 8 - assignable agent: COMPLETE

- Live on TD-4 and TD-5 (version 4.3.0): assigned from the Assignee field, waited for input, survived a restart of the agent service, created work on "approve", updated the decision on "no (synthetic)", stopped by Jira's Stop button and by the reply "stop", and continued in the same chat after stopping.
- A new agent must be enabled once: Agents button on a work item > Browse agents > All agents > AIxLab Coordinator > Enable. Judges need this step.
- Replying with streaming off shows each answer at once, which fixes the stale replies seen in Milestone 0.
- Jira offers no cancel while an agent waits, so the agent accepts "stop". Jira's session row can keep saying "Needs input" after a stop; the task itself is cancelled.
- Checked only with simulated Jira: repeated deliveries, partial failures, people without permission.
- Evidence: `docs/evidence/m8/`.

## Milestone 9 - running tests: COMPLETE

- Live: approval created 5 work items for interviews (TD-7..11) and 6 for a two-version test (TD-12..17), as the approving person, linked to TD-4. A "no" result moved 40/60 to 70/30 and changed the choice; an inconclusive result changed nothing. Both are marked as made-up data in Jira and the panel.
- Fixed on the way: a browser suggestion dropdown swallowed typed numbers, so it was replaced with a plain hint.
- Evidence: `docs/evidence/m9/`.

## Milestone 10 - organizational learning: COMPLETE

- Every result saves a finding. TD-5, a separate decision, found TD-4's result and labelled it "Needs lightweight validation", with the reasons and a link. The assigned agent mentioned the same finding.
- Labels come from fixed rules; no percentages are invented. "Likely reusable" and hiding findings from people without access are covered by automated tests only.
- AIxLab's own test work items no longer appear as connected work.
- Evidence: `docs/evidence/m10/`.

## Milestone 11 - MCP: COMPLETE

- A real MCP client signed in as the owner, with read-only permission, and called all four tools on the demo site. The 63.2% it returned matches a hand calculation. Evidence: `docs/evidence/m11/live-client-calls.txt`.
- Tools warn when an answer rests on made-up results.

## Milestone 12 - evaluation: COMPLETE

- Benchmark of 6,000 synthetic runs plus 80 real answers from a free local language model, with ablations and 95% ranges. Results and their limits: `docs/TEST_RESULTS.md`.

## Milestone 13 - deployment: COMPLETE

- Agent service: https://aixlab-agent.vercel.app, free plan. Production app 2.6.0 is installed in Jira and Confluence on the demo site.
- Full run on the empty production install (TD-23, operations example): Rovo suggestions, estimates, a test worth 14.1 points (matches a hand calculation), five Jira work items, a made-up "No" that moved 50% to 85% and changed the choice, and the assigned agent reporting it. Evidence: `docs/evidence/m13/`.
- Account ids are no longer stored. Unreadable text on busy buttons is fixed.
- Sharing with anyone is on. The link was opened and shows the install page; nobody has installed through it yet. It is in `submission/installation-guide.md`. Privacy and support pages are live.
- Agent approval, MCP tools and Teamwork Graph are now checked in production too: `docs/PRODUCTION_VERIFICATION.md`.

## Milestone 14 - bonus evidence: COMPLETE

See `docs/BONUS_PRIZE_EVIDENCE.md`. Marketplace needs its own approval.

## Milestone 15 - submission package: DRAFTED

Final audit: `docs/FINAL_CODEGEIST_READINESS_AUDIT.md`. `submission/` is written and the code is public at https://github.com/Kartavya1905/aixlab. The silent video is in `submission/video/`. Missing: voice-over, YouTube upload and the Devpost entry, all by the owner.
