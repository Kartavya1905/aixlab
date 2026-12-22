# UI and component audit

22 December 2026, 5:32 am EST (2:32 am PST). Production app 2.6.0.

"Live" means the production app in Jira. "Local browser" means the same panel and server code in Chrome with in-memory storage, used for faults we cannot cause in Jira. 20 of 58 rows were seen live.

## Summary
| Metric | Verified result |
|---|---|
| Interfaces inspected | 11: first use, set-up, options editor, estimates, Decision, evidence, Experiment, running test, Learning, agent, MCP |
| Interactive elements identified | 53 in the panel, plus 5 agent, MCP and permission checks (58 rows) |
| Interactive elements tested | 53 of 53 in the panel; 55 of 58 rows |
| Tests passed | 48 rows passed first time, 7 after a fix. Automated: 96 of 96 (82 app, 14 agent service) |
| Bugs discovered | 7 |
| Bugs fixed and retested | 7 |
| Open P0 defects | 0 |
| Open P1 defects | 0 |
| Blocked checks | 1 blocked, 2 not tested (plus dark theme inside Jira and a screen reader) |
| Overall UI readiness | Ready for the demo and for judging. Not yet tried by a second person or on a second site |

## Components
| Page / Component | Action tested | Expected behavior | Actual behavior | Status | Bug ID | Fix and retest evidence |
|---|---|---|---|---|---|---|
| First use | Help us decide what to do next | Starts a decision; button locked while busy | Works; a viewer gets a permission message | PASS | - | Local browser, Live (earlier runs) |
| First use | Try again (panel failed to load) | Loads again or repeats the reason | Repeats the reason while the fault lasts | PASS | - | Local browser |
| Set-up | Suggest these with Rovo | Opens Rovo, waits, shows its suggestion | Suggestion appeared without a reload | PASS | - | Live TD-4 |
| Set-up | Fill it in ourselves | Opens a blank form | Opens; there was no way back to Rovo | FIXED AND RETESTED | BUG-6 | Live TD-4 |
| Options editor | Objective field | Required, one line | Blank refused, line breaks removed | PASS | - | Local browser |
| Options editor | Option fields | Required, all different | Two identical options were accepted | FIXED AND RETESTED | BUG-5 | Local browser, unit test |
| Options editor | Remove option | Removes; at least 2 stay | As expected | PASS | - | Local browser |
| Options editor | Add an option | Adds, up to 5 | Hidden at 5 | PASS | - | Local browser |
| Options editor | Explanation fields | Required, all different | Two identical explanations were accepted | FIXED AND RETESTED | BUG-5 | Unit test |
| Options editor | "You would see" fields | Required | Blank refused | PASS | - | Local browser |
| Options editor | Remove explanation | Removes; at least 2 stay | As expected | PASS | - | Local browser |
| Options editor | Add an explanation | Adds, up to 5 | As expected (limit of 5 read in code) | PASS | - | Local browser |
| Options editor | Confirm these | Saves and moves to estimates | As expected | PASS | - | Local browser |
| Options editor | Discard suggestion (new) | Drops the suggestion, keeps confirmed work | Did not exist, so a suggestion could block the panel | FIXED AND RETESTED | BUG-1, BUG-2 | Live TD-4 |
| Options editor | Cancel | Closes without saving | As expected | PASS | - | Live TD-4 |
| Estimates | Likelihood fields | 0 to 100, must total 100 | 90 in total and -1 refused with a reason | PASS | - | Local browser |
| Estimates | Score fields | 0 to 100 | 101 refused | PASS | - | Local browser |
| Estimates | Show what matters | Saves and calculates | Correct; but after a colleague saved first, the reason vanished | FIXED AND RETESTED | BUG-3 | Local browser (found), Automated panel test |
| Estimates | Edit options | Opens the editor | As expected | PASS | - | Local browser |
| Tabs | Decision, Experiment, Learning; arrow, Home and End keys | Switch view and move focus | As expected | PASS | - | Live; keys: Local browser |
| Decision | Find a small test / See this test | Opens Experiment | As expected | PASS | - | Live TD-23, Local browser |
| Decision | Record the result | Opens the result form | As expected | PASS | - | Live TD-29 |
| Decision | Finish setting it up | Opens the unfinished approval | As expected | PASS | - | Automated panel test |
| Decision | Explain the numbers | Shows the working | Matches a hand calculation | PASS | - | Local browser |
| Decision | Change estimates | Opens with saved numbers | Numbers kept | PASS | - | Local browser |
| Decision | Edit options | Opens editor; locked during a test | Locked during a test | PASS | - | Live TD-29 |
| Decision | Connected work (expand) | Shows evidence | As expected | PASS | - | Local browser |
| Decision | History (expand) | Lists changes | As expected | PASS | - | Local browser |
| Evidence | Evidence links | Open the source | Confluence page opened in a new tab | PASS | - | Live TD-4 |
| Evidence | Try again (evidence failed) | Reads the sources again | Evidence shown after retry | PASS | - | Automated panel test |
| Experiment | Suggest tests with Rovo | Adds suggested tests | As expected | PASS | - | Local browser, Live (earlier runs) |
| Experiment | Add your own | Opens the form | As expected | PASS | - | Local browser |
| Experiment | Kind of test (dropdown) | Five kinds, each with its limits | Five different explanations shown | PASS | - | Local browser |
| Experiment | Five test text fields | Required | Blank refused | PASS | - | Local browser |
| Experiment | Add test | Adds it; at most 8 | The limit gave a wrong reason | FIXED AND RETESTED | BUG-7 | Local browser |
| Experiment | Cancel (new test) | Closes | As expected | PASS | - | Local browser |
| Experiment | Details (expand) | Shows the plan | As expected | PASS | - | Local browser |
| Experiment | Add / Change estimates | Opens the form | As expected | PASS | - | Local browser |
| Experiment | Five estimate fields | 0 to 100, required | Blank and 150 refused | PASS | - | Local browser |
| Experiment | Compare | Ranks tests, or says not worth it | 4.2 points, matches a hand calculation | PASS | - | Local browser |
| Experiment | Cancel (estimates) | Closes | As expected | PASS | - | Local browser |
| Experiment | Approve this test | Creates Jira work once | Double click made exactly 5 items. After a partial Jira failure the screen was out of date | FIXED AND RETESTED | BUG-4 | Live TD-36 to TD-40; failure: Automated panel test |
| Experiment | Remove | Removes the test | As expected | PASS | - | Local browser |
| Experiment | See what was learned | Opens Learning | As expected | PASS | - | Live TD-23 |
| Running test | Jira work for this test (expand) | Lists the items | 5 listed | PASS | - | Local browser |
| Running test | Jira work links | Open the item | Correct address requested | PASS | - | Local browser |
| Running test | Create the missing work | Creates only what is missing | 5 items after the retry | PASS | - | Automated panel test |
| Running test | Yes / No / Inconclusive | One answer, required | No answer refused with a message | PASS | - | Live TD-29 |
| Running test | What happened? | Optional note | Saved and shown | PASS | - | Live TD-29 |
| Running test | This is made-up data | Labels the result | Label shown on the result | PASS | - | Live TD-29 |
| Running test | Record the result | Updates the decision | Choice changed | PASS | - | Live TD-29 |
| Learning | What you believe now (expand) | Shows before and after | 60% to 30%, matches Bayes | PASS | - | Local browser |
| Learning | Source link of an earlier finding | Opens the original work item | TD-30 opened in a new tab | PASS | - | Live TD-23 |
| Agent | Assign, then approve in chat | Creates work only after approval | TD-31 to TD-35 created after "approve" | PASS | - | Live (earlier today, 2.4.0) |
| Agent | Give the result in chat | Updates the decision | Worked in development only | NOT TESTED | - | In production the panel was used |
| Agent | Stop | Ends the task, keeps the decision | Worked in development | NOT TESTED | - | Not repeated in production |
| MCP | Four read-only tools | Same numbers as the panel | Matched; wrong key refused | PASS | - | Live (earlier today, 2.4.0; code unchanged) |
| Permissions | Everything, as a second real person | Sees only what they may see | Needs a second account | BLOCKED | - | Automated tests only |

## States and quality
| State | What happens | Status | Where checked |
|---|---|---|---|
| Loading | Grey placeholder with a screen-reader label | PASS | Live TD-29, Local browser |
| Load error | Reason and Try again | PASS | Local browser |
| Read-only person | "You need permission to edit this work item" | PASS | Local browser (simulated) |
| No test needed | Says so plainly | PASS | Local browser |
| Every test costs too much | Act now | PASS | Local browser, Live TD-30 |
| Page reload | Running test and decision still there | PASS | Live TD-29 |
| Width of 320 px | No sideways scrolling on the first screen | PASS | Local browser |
| Dark theme | First screen readable | PASS | Local browser |
| Dark theme inside Jira | - | NOT TESTED | - |
| Screen reader | - | NOT TESTED | Labels and roles read in code only |
| Production log, last 24 h | 1 warning: brief Teamwork Graph outage at Atlassian, 09:05 UTC, handled | PASS | Forge logs |
| Settings, search, filters, pagination, uploads, charts | AIxLab has none | NOT APPLICABLE | - |

## Update, 22 December 2026
Dark theme inside Jira and a fresh installation on a second site were checked after this table was written. BUG-3 and BUG-5 (options) were also confirmed in production. See FINAL_BUG_FIX_REPORT.md for where each fix was tested.
