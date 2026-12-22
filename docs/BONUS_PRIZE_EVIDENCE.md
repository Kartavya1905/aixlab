# Bonus prize evidence

Statuses are explained in [PRODUCTION_VERIFICATION.md](PRODUCTION_VERIFICATION.md).

| Prize | Status | Implementation | Evidence |
|---|---|---|---|
| **Best Agents**: assignable agent | VERIFIED IN PRODUCTION | `rovo:agentConnector` over A2A. Recommends a test, waits for approval, creates Jira work, takes a result. `apps/remote-agent/`, `apps/forge/src/agent/` | `evidence/final/agent-approved-production.jpg`, `agent-jira-work-production.jpg`, `evidence/m8/` |
| **Best Agents**: Rovo agent and actions | VERIFIED IN PRODUCTION | `rovo:agent` with `action` modules. Suggests options, explanations and tests; people confirm | Demo video, `evidence/m13/` |
| **Atlassian MCP** | VERIFIED IN PRODUCTION | `rovo:mcp` with four read-only tools. `apps/forge/src/mcp/` | `evidence/final/mcp-production-calls.txt` |
| **Teamwork Graph** | VERIFIED IN PRODUCTION | Uses graph data as evidence, as the signed-in user. `apps/forge/src/context/graph.ts` | `evidence/final/teamwork-graph-production.jpg` |
| Teamwork Graph: goals | AUTOMATED TEST ONLY | Same query | - |
| **Marketplace** | BLOCKED | No listing. Needs the owner's approval, and probably a separate app registration, because a submitted app can no longer be shared by link | - |

## Limits
- The agent needs a host outside Forge, so the app is not eligible for "Runs on Atlassian".
- The agent's result reply ("yes", "no") was used live in development. In production the result was recorded in the panel.
- Graph data is never sent to the outside agent.
- MCP tools are off on each new site until an administrator turns them on.
- One submission can win at most one main prize and one bonus prize.
