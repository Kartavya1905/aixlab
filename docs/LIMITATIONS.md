# Limitations

**The method**
- Results are only as good as the team's estimates. AIxLab shows which estimates matter, but cannot tell whether they are right.
- Expected utility, Bayes' rule and value of information are established methods. What is new here is how they are applied: the consequential unknown as a first-class object inside everyday Jira work, tied to real work items and reusable findings.
- It assumes exactly one of the listed explanations is true, and that tests give a yes or no answer.
- It looks one test ahead. It does not plan sequences of tests.
- When estimates are very wrong and tests are expensive, simply acting now does about as well (see TEST_RESULTS.md).
- Findings match on shared words, so the same idea in different words can be missed. Every label says what to check.

**The product**
- A new agent must be enabled once per site before it appears in the Assignee list.
- Jira can keep showing "Needs input" after someone stops the agent with a typed "stop". The session itself is stopped.
- MCP tools are off until a site administrator turns them on.
- The assignable agent needs a host outside Forge. Without it, the Jira panel and the Rovo suggestions still work.
- Only tried on one Jira site, with one person. Permission differences between people are covered by automated tests, not live.
- The agent runs on a free Vercel plan, with no uptime guarantee.
- Findings are read from the 100 most recent results on a site.
