# Devpost submission

Written to match the real form, read on 22 December 2026. **The draft was filled in on 22 December 2026, 5:50 am EST, and not submitted.** Still empty: video link, submitter type, country, province, organization, Forge experience, two opinion questions, three eligibility boxes.
Deadline: **22 December 2026, 12:00 pm Pacific (3:00 pm Eastern)**.

**The form accepts only one bonus prize.** Suggested: Best Agents. It is our deepest integration, and it was run live in production.

# Step 2: Project overview
**Project name:** AIxLab

**Elevator pitch:** AIxLab finds the one unanswered question that could change your team's decision, and tells you whether it is worth testing before you act.

**Thumbnail:** `demo-assets/thumbnail-devpost-3x2.png` (3:2; use `thumbnail.png` for YouTube)

# Step 3: Project details
**Built with:** atlassian-forge, jira, confluence, rovo, teamwork-graph, mcp, a2a, typescript, react, zod, vercel

**"Try it out" links:** https://github.com/Kartavya1905/aixlab

**Image gallery:** the six numbered images in `demo-assets/`

**Demo video URL:** ADD YOUR PUBLIC YOUTUBE LINK

**About the project** (paste from here to Step 4)

## Inspiration
Teams rarely lack ideas or data. They lack a clear view of what they do not know. So they test what is easy, test nothing, or keep testing after the answer has stopped mattering.

## What it does
AIxLab works on a Jira work item, in four steps.

1. **Decision.** Rovo reads the connected work and suggests options and explanations. The team corrects them and adds its own estimates.
2. **Unknown.** AIxLab shows the best choice today, and the question that could change it.
3. **Experiment.** It compares small tests by what they are worth after their cost. If none is worth it, it says "act now". Once a person approves a test, it creates the Jira work.
4. **Learning.** The result updates the team's beliefs and shows whether the decision changed. Later decisions can find it, with a label saying how far to trust it.

In our example, a fictional company called Northstar takes nine days to approve purchases. A checklist looks slightly better than a second approver. AIxLab shows that this depends on why requests are slow, and that reviewing 50 past requests is worth 14.1 points after its cost. In the made-up result, few requests were sent back, so the best choice becomes a second approver.

## How we built it
Rovo provides words, people provide numbers, and ordinary code does the arithmetic. The data format has no place for a number from the model. The same calculation serves the panel, the agent and the MCP tools, so they cannot disagree. The assignable agent uses the A2A protocol and runs on a small service outside Forge.

## Challenges
- Keeping the idea simple. The method is old, but most teams should never need to see it.
- Making the agent wait safely for a person, even after a restart, without creating work twice.
- Being honest about reuse: a finding from another team is offered with its conditions, not as a fact.

## Accomplishments
- "Act now" is a real answer. In our benchmark, removing it cost AIxLab 4.05 points when tests were expensive.
- 96 automated tests, and a benchmark of 6,000 synthetic runs. With moderately wrong estimates, AIxLab lost about half as many points as always acting now when tests were cheap, and about a quarter fewer when they were expensive.
- The agent, the MCP tools and Teamwork Graph were all used live in production.

## What we learned
The useful question is not "what can we test?" but "what would change our mind?".

## What's next
Trying it with real teams, more than one test ahead, and matching findings that use different words.

## Honest limits
Results depend on the team's estimates. The app has been tried by one person so far. All example data is made up.

# Step 4: Additional info
| Field | Answer |
|---|---|
| Submitter type | YOU: Individual, unless you have a team |
| Country of residence | YOU |
| Canadian province, or N/A | YOU |
| Organization name | N/A, unless you represent one |
| Start date | November 30, 2026 (confirmed by the owner) |
| New or existing | New |
| Installation link | See below |
| App ID | ed88260e-efd1-49be-9c8c-72747f74b035 |
| Category | Apps for Business Teams |
| Bonus prize | Best Agents - Rovo/Assignable agents (chosen by the owner, saved in the draft) |
| Marketplace URL | Leave empty |
| How much did it help you learn? | YOU |
| How likely to use Forge again? | YOU |
| Age, eligibility and employment boxes | YOU: only you can confirm these |

**Installation link:** https://developer.atlassian.com/console/install/ed88260e-efd1-49be-9c8c-72747f74b035?signature=AYABeDqmkHRA%2FpaijkJd%2F26Ar1gAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBLGVfiKe%2BFPl5pYgD2An%2BnQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDAdp%2BNc0tlDPRHKV3QIBEIA76PBCNdaUFfTfahwcaifK4%2BY7ZtNBcjQvYxZfKvPHvRZuH%2FW799mv6lH5exzrjER37yDuOnZIa6adPHoAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHTLf5IPpngHz64%2BCDsVVBiAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMe%2BArTHs4nXp7pW4AAgEQgDu94RUbD9MD%2FWm3rht%2Fq969eDa24rhp2MsatQ7%2F5Bh5zZ44pSWE%2F7JxmbTVaCfjcys4K1%2Fo3%2BZlIZWySgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAfxySNZQB7e0ouTspIQWZJ8AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy%2FaesQO6qAMyMx39ACARCAOyTRKCKJ5g858NwSd%2BuK60rxcYq0u%2BdQwqAfiXgDGe4FT8foFZkYhq3tyWFplEYULsrosc7yiieVG2XjAgAAAAAMAAAQAAAAAAAAAAAAAAAAAMkPAaLgznaAZyfBTxawoDP%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJBQ4wVkfZFU97ZDkCqoumJBiCmlZq9a5aFMSE79YrLv5SX0%2FcyhQCWsTD%2Bv7BtKtxUwJcfi%2F63HcB26vthIsq6430%3D&product=jira&product=confluence

**Testing instructions:**
You need a Jira Cloud site where you are an administrator. Rovo is optional: every suggestion can also be typed in.
1. Open the installation link and select Get app. Choose your site, tick Confluence if you want pages as evidence, and select Install.
2. Open any work item. Under the title, select the "View app actions" button, then AIxLab.
3. Select "Help us decide what to do next", then "Suggest these with Rovo" or "Fill it in ourselves". Confirm, then add your estimates.
4. On Experiment, add a test and its estimates. AIxLab recommends it, or says to act now.
5. Select "Approve this test" to create the Jira work, then record a result and see what changed under Learning.
6. To use the agent: Agents button on the work item, Browse agents, All agents, AIxLab Coordinator, Enable. Then assign the work item to it and reply "approve".
7. For MCP: Atlassian Administration, Connected apps, AIxLab, Enable tools. Connect a client to https://mcp.atlassian.com/forge/ed88260e-efd1-49be-9c8c-72747f74b035
No login is needed from us. Example numbers to enter: https://github.com/Kartavya1905/aixlab/blob/main/submission/judging-checklist.md

**How it meets the main technology requirement:**
AIxLab is built on Forge.
- Jira: the panel sits on the work item, and an approved test becomes linked Jira work items.
- Confluence: linked pages become evidence.
- Rovo: a Rovo agent suggests options, explanations and tests through Forge actions, and people confirm them.
- Assignable agent (rovo:agentConnector): recommends a test, waits for approval, then creates the Jira work.
- Teamwork Graph: finds related work, as the signed-in user.
- MCP (rovo:mcp): four read-only tools give other AI clients the same answers.
- Forge storage keeps decisions, results and findings.

**Why this track:**
AIxLab is for teams in operations, product, marketing or support who must choose with incomplete information. It gives them the one question worth answering first, or tells them to act now, in the Jira work item they already use.

**Experience building with Forge** (check that this matches your own view):
Worked well: running every call as the current user made permissions simple, entity storage handled two people editing at once, and Rovo actions ask the person before changing anything. Struggled with: after a paused agent task got a reply, Jira first showed the old state, so we turned streaming off. A new agent must also be enabled on each site before it can be assigned, which is easy to miss. Would improve: a clearer first-use step for assignable agents, and Teamwork Graph replies that say when a permission is missing instead of returning fewer results.

**AI tools used** (please keep this accurate):
Claude Code for development, testing and editing the demo video. Atlassian Rovo inside the app. A local qwen2.5:7b model as a comparison in our benchmark.
