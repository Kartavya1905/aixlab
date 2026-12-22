# Production verification

Checked on 22 December 2026 on the owner's demo site. Rechecked in part on 2.6.0, see `FINAL_UI_COMPONENT_AUDIT.md`. Production app 2.4.0 (the purchase approvals run used 2.3.0; the only change since is how percentages are rounded).

| Check | Status | What was seen | Evidence |
|---|---|---|---|
| Full loop to "Act now" | VERIFIED IN PRODUCTION | TD-30: suggestions, estimates, three tests compared, approval, made-up result, changed decision, "Act now" | Demo video, `evidence/final/act-now-production.jpg` |
| Rovo suggestions | VERIFIED IN PRODUCTION | Options, explanations and tests suggested on TD-29 and TD-30, naming the linked Confluence page | Demo video |
| Agent creates Jira work only after approval | VERIFIED IN PRODUCTION | TD-30 had no linked work. After the reply "approve", TD-31 and subtasks TD-32 to TD-35 were created and linked | `evidence/final/agent-approved-production.jpg`, `agent-jira-work-production.jpg` |
| Teamwork Graph: related work | VERIFIED IN PRODUCTION | On TD-4, four related work items came back from the graph and were shown as connected work | `evidence/final/teamwork-graph-production.jpg` |
| Teamwork Graph: goals | AUTOMATED TEST ONLY | The site's "Atlassian Home for Jira Cloud" app is off, so no work item can have a goal | - |
| MCP: all four tools | VERIFIED IN PRODUCTION | A real client signed in with read-only access. Results of 11.125 and 5.125 match the panel (11.1 and 5.1) and a hand calculation | `evidence/final/mcp-production-calls.txt` |
| MCP: wrong work item key | VERIFIED IN PRODUCTION | "You do not have access to this work item" | same file |
| Reuse of earlier learning | VERIFIED IN PRODUCTION | TD-23's finding was offered on TD-30 with a caution, and not on the unrelated TD-29 | Demo video |
| Installation link opens | VERIFIED IN PRODUCTION | The page shows the app and its permissions | - |
| Installing through the link on another site | BLOCKED | Needs a second Jira site and its administrator | - |
| Two people with different permissions | AUTOMATED TEST ONLY | Needs a second real account | - |

## Fixed during this check
Two probabilities could be rounded to 48% and 53%, which adds up to 101%. Percentages that share one whole now always add up to 100, in the panel and in the agent's messages. A test covers it.

## Worth knowing
- "Nothing found in Teamwork Graph" appeared on TD-29 and TD-30 when they were new, although TD-29 has a linked work item. The older TD-4 returned its relations. The likely reason is that the graph needs time to pick up new links; this was not confirmed.
- TD-4 also carries a development decision. It now has an empty production decision as well.
