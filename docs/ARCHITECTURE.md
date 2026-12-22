# Architecture

One Forge app (`apps/forge`), no extra services. Everything runs and stores data on Forge.

```
Jira panel (ui/, Custom UI)      Assignable agent (M8)      MCP tools (M11)
             \                          |                      /
              index.ts: thin handlers; ids come from Forge context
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
| `agent/coordinator` | Legal workflow transitions |
| `context/` | Jira, Confluence and Teamwork Graph evidence, read as the user |
| `service` | Use cases and access checks |
| `mcp/tools` | Access-checked reads over the same store |

## Decisions
1. **Engines are pure.** No Forge imports, so the math is reproducible and tested locally.
2. **One workflow, several front ends.** The panel and the agent drive the same state machine. The panel is the source of truth because Jira shows agent replies one turn late (see PROJECT_STATE.md).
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
- **Permissions:** view access is checked by reading the issue as the user; edits also need Jira's Edit permission.
- **Migrations:** `store/migrations.ts` upgrades one schema version at a time, on first read.

## Context (Milestone 3)
Each source implements one interface and may fail or time out alone. Only evidence references are stored; titles are loaded live for each viewer, so nobody sees the title of something they cannot open. `shareable()` removes graph-only evidence before anything could leave Forge.

## Suggestions and numbers (Milestones 4 to 6)
Rovo writes words: objective, options, explanations, test designs. The schemas have no place for a number, so an invented one is rejected. People give every number. The engine does all arithmetic. An AI suggestion is stored separately and used only after a person confirms it.

The **consequential unknown** is the question with the highest value under a perfect answer. A question that cannot change the choice has value zero and is never shown.
