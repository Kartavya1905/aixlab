# Architecture

One Forge app (`apps/forge`) holds all data and logic. A small stateless service (`apps/remote-agent`) lets AIxLab be assigned to a work item; it reuses the same code and stores nothing.

```
Jira panel (ui/, Custom UI)    Assignable agent (remote-agent/)    MCP tools
             \                          |                          /
      index.ts (Forge) and handler.ts (remote): thin; ids come from signed context
                                        |
                              service.ts: use cases
        /                 |                    |                  \
  context/ (adapters)  engine/ (pure math)  agent/coordinator   store/ (repository)
  Jira, then           decision, experiment, (state machine)    Forge-hosted storage
  Confluence and graph finding
```

| Module | Responsibility |
|---|---|
| `engine/decision` | Expected utility, Bayes, EVSI, net value |
| `engine/analysis` | Best option today, consequential unknowns, sensitivity |
| `engine/experiment` | Compare tests, or recommend acting now; causal limits |
| `engine/finding` | Reuse labels with reasons |
| `run` | Approve a test (creates Jira work once), record its result, save the finding |
| `learning` | Findings from other decisions that this person may see |
| `agent/coordinator` | What the agent says next, and what a reply means |
| `agent/tasks` | Agent sessions: start, reply, stop; safe to retry |
| `context/` | Jira, Confluence and Teamwork Graph evidence, read as the user |
| `service` | Use cases and access checks |
| `mcp/tools` | Four read-only tools over the same store and access checks |

## Decisions
1. **Engines are pure.** No Forge imports, so the math is reproducible and tested locally.
2. **One workflow, several front ends.** The panel and the agent drive the same state machine. The panel is the source of truth and works without the agent.
3. **Jira enforces access.** Reads run as the current user before any stored decision is returned.
4. **Language reasoning goes through Rovo**, never Forge LLM (no free allowance). LLM output is only ever a proposal the user confirms.
5. **No quantitative recommendation before confirmation.** `recommend()` refuses an unconfirmed decision.

## Storage (Milestone 2)
Forge Custom Entity Store, six entities with one shape: `version`, `group`, `sort`, `data`.

- **Validation:** Zod schemas in `domain/types.ts` check every write and every read.
- **Conflicts:** each write names the version it replaces; Forge rejects it if the record moved on.
- **Atomic:** all changes and their audit entry commit in one transaction (limit 25 operations).
- **Idempotent:** the audit key contains the request id, so a retried request cannot apply twice.
- **Tenants:** Forge namespaces storage per app, environment and installation. We rely on that platform guarantee; we have not tested it with a second site.
- **Personal data:** no account id is stored. Jira records who created each work item.
- **Permissions:** view access is checked by reading the issue as the user; edits also need Jira's Edit permission.
- **Migrations:** `store/migrations.ts` upgrades one schema version at a time, on first read.

## Context (Milestone 3)
Each source implements one interface and may fail or time out alone. Only evidence references are stored; titles are loaded live for each viewer, so nobody sees the title of something they cannot open. `shareable()` removes graph-only evidence before anything could leave Forge.

## Suggestions and numbers (Milestones 4 to 6)
Rovo writes words: objective, options, explanations, test designs. The schemas have no place for a number, so an invented one is rejected. People give every number. The engine does all arithmetic. An AI suggestion is stored separately and used only after a person confirms it.

The **consequential unknown** is the question with the highest value under a perfect answer. A question that cannot change the choice has value zero and is never shown.

## Assignable agent (Milestone 8)
Jira signs every request. The service checks the signature, issuer, audience and expiry before reading anything, then calls Jira **as the person who assigned it** and AIxLab's Forge storage as the app. It keeps no state, so it can restart at any time. A repeated message changes nothing. It logs the method, state and time, never message text. Teamwork Graph data is never sent to it.

## Running a test (Milestone 9)
Approval first claims the test in storage, then creates the Jira work under one label. If Jira fails halfway, a retry finds what already exists and creates only the rest. A result updates beliefs with Bayes' rule; an inconclusive one changes nothing.

## Reuse (Milestone 10)
Each result also saves a **finding**: explanation, people, measure, kind of test, date, and whether the data was made up. Another decision finds it by shared wording. The label comes from fixed rules and always says why. A finding is shown only to people who can open the work item it came from.

## MCP (Milestone 11)
`rovo:mcp` exposes `aixlab_get_decision`, `aixlab_find_consequential_unknown`, `aixlab_compare_experiments` and `aixlab_get_reusable_finding`. All are read-only and run as the signed-in person. An administrator must switch them on for each site.
