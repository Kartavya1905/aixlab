# Bonus prize evidence

VERIFIED means seen working on the live demo site. The last column says which version.

| Target | Status | What works | Evidence | Seen in |
|---|---|---|---|---|
| **Best Agents**: assignable agent | VERIFIED | Assigned from the Assignee field, waits for people, survives a restart, creates Jira work on approval, updates the decision from a result, can be stopped | `evidence/m8/`, `evidence/m10/agent-mentions-earlier-finding.jpg`, `evidence/m13/production-agent.jpg` | Development in full; production: assignment and answer |
| Best Agents: Rovo suggestions | VERIFIED | Rovo proposes options, explanations and tests from connected work; people confirm them and give every number | `evidence/m4/`, `evidence/m6/`, `evidence/m13/` | Both |
| **Atlassian MCP** | VERIFIED | Four read-only tools, all called by a real MCP client signed in as a Jira user | `evidence/m11/live-client-calls.txt` | Development |
| **Teamwork Graph** | VERIFIED | Related work found through the graph appears as evidence with its reason, and merges with Jira's own links. Lookups run inside Forge and are never sent to the outside agent | `evidence/m3/three-sources-live.jpg` | Development |
| Teamwork Graph: goals | PENDING | Tested in code only; the site's "Atlassian Home for Jira Cloud" app is switched off | - | - |
| **Marketplace** | NOT IMPLEMENTED | Needs a listing and the owner's approval | - | - |
| "Runs on Atlassian" badge | NOT IMPLEMENTED | Not eligible, because the assignable agent uses a host outside Forge | - | - |
