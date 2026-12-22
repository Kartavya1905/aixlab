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

| Module | Responsibility | State after M1 |
|---|---|---|
| `engine/decision` | Expected utility, Bayes, EVSI, net value | Working, worked example tested |
| `engine/experiment` | Rank candidates, or recommend acting now | Working |
| `engine/finding` | Reuse labels with reasons | Working rules, no stored findings yet |
| `agent/coordinator` | Legal workflow transitions | Working, not connected to an agent yet |
| `context/jira` | Work item and its linked work, as the user | Live |
| `context/` Confluence, graph | Same `ContextSource` interface | Milestone 3 |
| `mcp/tools` | Access-checked reads over the same store | Function only, not exposed yet |

## Decisions
1. **Engines are pure.** No Forge imports, so the math is reproducible and tested locally.
2. **One workflow, several front ends.** The panel and the agent drive the same state machine. The panel is the source of truth because Jira shows agent replies one turn late (see PROJECT_STATE.md).
3. **Jira enforces access.** Reads run as the current user before any stored decision is returned.
4. **Language reasoning goes through Rovo**, never Forge LLM (no free allowance). LLM output is only ever a proposal the user confirms.
5. **No quantitative recommendation before confirmation.** `recommend()` refuses an unconfirmed decision.
