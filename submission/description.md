# AIxLab: Decision Discovery for Teams

**Category:** Apps for Business Teams

AIxLab finds the one unanswered question that could change your team's decision, and tells you whether it is worth testing.

## The problem
Teams rarely lack ideas or data. They lack a clear view of what they do not know. So they test what is easy, or test nothing, or keep testing after the answer has stopped mattering.

## What it does
1. **Decision.** Open a Jira work item. Rovo reads the connected work and suggests options and competing explanations. The team corrects them and adds its own estimates.
2. **Unknown.** AIxLab shows the best choice today, and the question that could change it.
3. **Experiment.** It compares small tests by what they are worth after their cost. If none is worth it, it says **act now**. When a person approves a test, it creates the Jira work.
4. **Learning.** The result updates the team's beliefs and shows whether the decision changed. Later decisions can find the result, with a label saying how far to trust it.

## Example (fictional company, made-up data)
Northstar's purchase approvals take nine days. A mandatory checklist looks slightly better than a second approver. AIxLab points out that this depends on why requests are slow, and that reviewing 50 past requests is worth 14.1 points after its cost. The logs show few requests sent back. The best choice becomes a second approver, and the team avoids building the wrong thing.

## Built with
Forge (Custom UI, Custom Entity Store), Rovo agent and actions, an assignable agent over A2A, Teamwork Graph, Jira and Confluence APIs, and `rovo:mcp`. TypeScript, React and Zod.

## Tested
90 automated tests, a full run on a clean production install, and a benchmark of 6,000 synthetic runs. With moderately wrong estimates, AIxLab lost about half as many points as always acting now when tests were cheap, and about a quarter fewer when tests were expensive. [Results and limits](../docs/TEST_RESULTS.md).
