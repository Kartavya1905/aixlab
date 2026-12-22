# Architecture in one page

```mermaid
flowchart LR
  P[Jira panel] --> S[AIxLab workflow]
  R[Rovo agent] --> S
  M[MCP tools, read-only] --> S
  A[Assignable agent on Vercel] --> S
  S --> E[Decision engine: plain code, no AI]
  S --> D[(Forge storage)]
  S --> C[Jira, Confluence, Teamwork Graph]
```

- One workflow serves the panel, the agents and the tools, so they always agree.
- Jira decides who can see and change a decision. Reads run as the current person.
- Approval is required before any work is created. Retrying never creates duplicates.
- The assignable agent stores nothing, checks Jira's signature on every request, and never receives Teamwork Graph data.
- No account ids are stored.

More: [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md)
