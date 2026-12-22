# Devpost submission

Deadline: **Tuesday 22 December 2026, 12:00 pm Pacific (3:00 pm Eastern)**. Devpost shows its exact form only after an entry is started, so the sections below follow the official "What to submit" list and Devpost's usual questions.

**Project name:** AIxLab

**Tagline:** Finds the one question that could change your team's decision, and tells you if it is worth testing.

**Category:** Apps for Business Teams

**Bonus prizes:** Best Agents, Best app with Atlassian MCP, Best apps with Teamwork Graph integration

**Video:** ADD YOUR PUBLIC YOUTUBE LINK

**Code:** https://github.com/Kartavya1905/aixlab

**Installation link:** https://developer.atlassian.com/console/install/ed88260e-efd1-49be-9c8c-72747f74b035?signature=AYABeDqmkHRA%2FpaijkJd%2F26Ar1gAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBLGVfiKe%2BFPl5pYgD2An%2BnQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDAdp%2BNc0tlDPRHKV3QIBEIA76PBCNdaUFfTfahwcaifK4%2BY7ZtNBcjQvYxZfKvPHvRZuH%2FW799mv6lH5exzrjER37yDuOnZIa6adPHoAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHTLf5IPpngHz64%2BCDsVVBiAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMe%2BArTHs4nXp7pW4AAgEQgDu94RUbD9MD%2FWm3rht%2Fq969eDa24rhp2MsatQ7%2F5Bh5zZ44pSWE%2F7JxmbTVaCfjcys4K1%2Fo3%2BZlIZWySgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAfxySNZQB7e0ouTspIQWZJ8AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy%2FaesQO6qAMyMx39ACARCAOyTRKCKJ5g858NwSd%2BuK60rxcYq0u%2BdQwqAfiXgDGe4FT8foFZkYhq3tyWFplEYULsrosc7yiieVG2XjAgAAAAAMAAAQAAAAAAAAAAAAAAAAAMkPAaLgznaAZyfBTxawoDP%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJBQ4wVkfZFU97ZDkCqoumJBiCmlZq9a5aFMSE79YrLv5SX0%2FcyhQCWsTD%2Bv7BtKtxUwJcfi%2F63HcB26vthIsq6430%3D&product=jira&product=confluence

**Test instructions:** https://github.com/Kartavya1905/aixlab/blob/main/submission/installation-guide.md

**Built with:** atlassian-forge, jira, confluence, rovo, teamwork-graph, mcp, a2a, typescript, react, zod, vercel

**Images:** `demo-assets/`, with `thumbnail.png` as the cover

## Inspiration
Teams rarely lack ideas or data. They lack a clear view of what they do not know. So they test what is easy, test nothing, or keep testing after the answer has stopped mattering.

## What it does
AIxLab works on a Jira work item, in four steps.

1. **Decision.** Rovo reads the connected work and suggests options and explanations. The team corrects them and adds its own estimates.
2. **Unknown.** AIxLab shows the best choice today, and the question that could change it.
3. **Experiment.** It compares small tests by what they are worth after their cost. If none is worth it, it says "act now". Once a person approves a test, it creates the Jira work.
4. **Learning.** The result updates the team's beliefs and shows whether the decision changed. Later decisions can find it, with a label saying how far to trust it.

In our example, a fictional company called Northstar takes nine days to approve purchases. A checklist looks slightly better than a second approver. AIxLab shows that this depends on why requests are slow, and that reviewing 50 past requests is worth 14.1 points after its cost. In the made-up result, few requests were sent back, so the best choice becomes a second approver.

## How it meets the technology requirement
AIxLab is a Forge app. The panel is Custom UI in Jira, and decisions are kept in Forge storage. Rovo suggests options and tests. An assignable agent works inside Jira. Confluence pages and Teamwork Graph relations become evidence. A Forge MCP module gives other AI clients four read-only tools.

## How we built it
Rovo provides words, people provide numbers, and ordinary code does the arithmetic. The data format has no place for a number from the model. The same calculation serves the panel, the agent and the MCP tools, so they cannot disagree. The assignable agent uses the A2A protocol and runs on a small service outside Forge.

## Challenges
- Keeping the idea simple. The method is old, but most teams should never need to see it.
- Making the agent wait safely for a person, even after a restart, without creating work twice.
- Being honest about reuse: a finding from another team is offered with its conditions, not as a fact.

## Accomplishments
- "Act now" is a real answer. In our benchmark, removing it cost AIxLab 4.05 points when tests were expensive.
- 91 automated tests, and a benchmark of 6,000 synthetic runs. With moderately wrong estimates, AIxLab lost about half as many points as always acting now when tests were cheap, and about a quarter fewer when they were expensive.
- The agent, the MCP tools and Teamwork Graph were all used live in production.

## What we learned
The useful question is not "what can we test?" but "what would change our mind?".

## What's next
Trying it with real teams, more than one test ahead, and matching findings that use different words.

## Bonus prize notes
**Best Agents.** AIxLab Coordinator is assigned like a teammate. It recommends a test, explains what each result would mean, waits, and creates the Jira work only after approval. A second Rovo agent suggests options, explanations and tests through Forge actions.

**Atlassian MCP.** Four read-only tools: get a decision, find the question that matters, compare tests, and get reusable findings. A real client called all four in production, and the numbers matched the panel.

**Teamwork Graph.** AIxLab reads related work from the graph as the signed-in user and shows it as evidence, with the reason it is related. Graph data is never sent to the outside agent.

## Honest limits
Results depend on the team's estimates. The app has been tried on one site, by one person. All example data is made up.
