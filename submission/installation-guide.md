# Installation guide for judges

You need a Jira Cloud site where you are an administrator. Rovo and Confluence are optional.

**Installation link:** [Install AIxLab](https://developer.atlassian.com/console/install/ed88260e-efd1-49be-9c8c-72747f74b035?signature=AYABeDqmkHRA%2FpaijkJd%2F26Ar1gAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBLGVfiKe%2BFPl5pYgD2An%2BnQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDAdp%2BNc0tlDPRHKV3QIBEIA76PBCNdaUFfTfahwcaifK4%2BY7ZtNBcjQvYxZfKvPHvRZuH%2FW799mv6lH5exzrjER37yDuOnZIa6adPHoAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHTLf5IPpngHz64%2BCDsVVBiAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMe%2BArTHs4nXp7pW4AAgEQgDu94RUbD9MD%2FWm3rht%2Fq969eDa24rhp2MsatQ7%2F5Bh5zZ44pSWE%2F7JxmbTVaCfjcys4K1%2Fo3%2BZlIZWySgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAfxySNZQB7e0ouTspIQWZJ8AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy%2FaesQO6qAMyMx39ACARCAOyTRKCKJ5g858NwSd%2BuK60rxcYq0u%2BdQwqAfiXgDGe4FT8foFZkYhq3tyWFplEYULsrosc7yiieVG2XjAgAAAAAMAAAQAAAAAAAAAAAAAAAAAMkPAaLgznaAZyfBTxawoDP%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJBQ4wVkfZFU97ZDkCqoumJBiCmlZq9a5aFMSE79YrLv5SX0%2FcyhQCWsTD%2Bv7BtKtxUwJcfi%2F63HcB26vthIsq6430%3D&product=jira&product=confluence)

## 1. Install
Open the installation link, select **Get app**, choose your site, tick **Confluence** if you want its pages as evidence, and select **Install**. This was tested on a second, separate site on 22 December 2026 (Jira only).

## 2. Try the panel (about 3 minutes)
1. Create a Jira work item, for example "Improve onboarding activation before launch".
2. Under the title, select the **View app actions** button, then **AIxLab**. The panel stays on this work item from now on.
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
