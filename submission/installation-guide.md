# Installation guide for judges

You need a Jira Cloud site where you are an administrator, with Rovo turned on. Confluence is optional.

**Installation link:** PASTE_LINK_HERE

## 1. Install
Open the installation link, select **Get app**, choose your site and **Jira**, review the permissions and confirm. To use Confluence pages as evidence, repeat this for **Confluence**.

## 2. Try the panel (about 3 minutes)
1. Create a Jira work item, for example "Improve onboarding activation before launch".
2. Select the **apps button** beside the title, then **AIxLab**. The panel stays on this work item from now on.
3. Select **Help us decide what to do next**, then **Suggest these with Rovo**, or **Fill it in ourselves** to work without Rovo.
4. Check the options and explanations, and select **Confirm these**.
5. Enter how likely each explanation is, and how well each option would work. AIxLab shows the best choice today and the one question that could change it.
6. On **Experiment**, add a test and its estimates. AIxLab recommends the test, or tells you to act now.
7. Select **Approve this test**. Real Jira work items are created and linked.
8. Record a result, ticking **This is made-up data for a trial run**. The Learning view shows whether the decision changed.

## 3. Assign the agent
A new agent has to be enabled once:
1. On the work item, select the **Agents button** beside the title, then **Browse agents** and **All agents**.
2. Find **AIxLab Coordinator**, open it and select **Enable**.
3. Set the **Assignee** to AIxLab Coordinator and open its session. Reply **approve**, a result such as **yes** or **no**, or **stop**.

## 4. Use the tools from an AI client (optional)
In Atlassian Administration: **Apps > Sites > your site > Connected apps > AIxLab > Enable tools**. Then connect an MCP client to
`https://mcp.atlassian.com/forge/ed88260e-efd1-49be-9c8c-72747f74b035`.
