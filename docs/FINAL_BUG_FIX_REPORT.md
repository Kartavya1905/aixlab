# Bug fixes from the final audit

22 December 2026, 5:32 am EST (2:32 am PST). Fixes went out in production 2.5.0 (BUG-1, 2, 3, 5, 6, 7) and 2.6.0 (BUG-4).

| Bug ID | Severity | Component | Reproduction steps | Root cause | Fix applied | Regression test | Final status |
|---|---|---|---|---|---|---|---|
| BUG-1 | P0 | Running test | While a test runs, let Rovo suggest new options | The panel always showed the suggestion first; saving it was refused and nothing could close it, so the result form could not be reached | A suggestion is refused while a test runs; a waiting one can be discarded | run.test.ts: "a late suggestion cannot hide the result form" | Fixed, in production. Refusal retested in a local browser |
| BUG-2 | P1 | Options editor | Confirm a decision, then get a new Rovo suggestion | There was no way to refuse a suggestion | New "Discard suggestion" button | panel.test.tsx, run.test.ts (permission) | Fixed, retested live on TD-4 |
| BUG-3 | P1 | Estimates and options forms | Open the form; a colleague saves; press Show what matters | The form was rebuilt with the new version, and its message was lost with it | The panel now shows the message above the form | panel.test.tsx (seen to fail without the fix) | Fixed, in production. Retested by the panel test, not by two people |
| BUG-4 | P1 | Approve this test | Jira creates only part of the work; press Approve again | The panel was not refreshed, so the retry wrongly blamed a colleague | The panel refreshes and offers "Create the missing work" | panel.test.tsx | Fixed, in production. Retested by the panel test |
| BUG-5 | P2 | Options editor | Enter the same option or explanation twice | Only Rovo suggestions were checked for repeats | Refused with a clear reason | service.test.ts | Fixed, options retested in a local browser |
| BUG-6 | P2 | Set-up | Press "Fill it in ourselves", then change your mind | No Cancel in this state | Cancel added | None: clicked in a browser | Fixed, retested live on TD-4 |
| BUG-7 | P2 | Add test | Add a ninth test | A general message was used | "Only 8 tests can be listed. Remove one first." | None: checked in a local browser | Fixed and retested |

Earlier the same day: two percentages could show as 48% and 53%. Fixed in 2.4.0, with a test.

Known and left open (P3): on Experiment, "Add your estimates to see which test is worth running" stays visible after every test has estimates.

## Where each fix was tested (updated 22 December 2026, 6:00 am EST)
| Bug | Severity | In production, in Jira | Local browser | Automated test |
|---|---|---|---|---|
| BUG-1 | P0 | No | Yes | Yes |
| BUG-2 | P1 | Yes (TD-4) | Yes | Yes |
| BUG-3 | P1 | Yes (AIT-1, two tabs, same person) | - | Yes |
| BUG-4 | P1 | No: needs Jira to fail halfway | No | Yes |
| BUG-5 | P2 | Yes for options (AIT-1) | Yes | Yes |
| BUG-6 | P2 | Yes (TD-4) | - | No |
| BUG-7 | P2 | No | Yes | No |

All seven fixes are deployed. No open P0 or P1 defects are known.
