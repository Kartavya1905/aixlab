# Shot list, V2

Every app shot is a real screen recording of the installed production app.

- `v2a.mkv`: version 2.6.0, 22 December 2026, purchase approvals on TD-41 and its Jira work TD-42 to TD-46.
- `v2b.mkv`: version 2.6.0, 22 December 2026, product launch on TD-29 and connected work on TD-4.
- `a2.mkv`: shots 27 and 28 only. TD-29 filmed earlier the same day on version 2.3 or 2.4, before its result was recorded. That state cannot be filmed again without changing TD-29.

TD-41 is a new, labelled demo copy, made so that approval and Jira creation could be filmed live. TD-23, TD-29 and TD-30 were opened but not changed. The recordings stay on the computer and are not in the repository.

| # | Source | What it shows |
|---|---|---|
| 1 | Title card | Title, then the question fades in |
| 2 | v2a.mkv 1-8.5 s, 0.8x speed | The Jira work item with the problem |
| 3 | v2a.mkv 32-39.5 s | The AIxLab panel opens |
| 4 | v2a.mkv 51-58 s | Connected work list |
| 5 | v2a.mkv 81-87.5 s | Rovo's suggestion in chat |
| 6 | v2a.mkv 97-102 s, 0.75x speed | Evidence and the Confirm button |
| 7 | v2a.mkv 128.5-134.4 s, 0.8x speed | Option 3 and explanation 1 are reworded |
| 8 | v2a.mkv 163.5-171 s, 0.85x speed | Scores are typed into the table |
| 9 | v2a.mkv 173.7-187 s, 0.9x speed | The decision card with the question that matters |
| 10 | v2a.mkv 195.5-203 s | Explain the numbers: 52.5, 50 and 10 |
| 11 | v2a.mkv 217.5-225 s | Learned elsewhere, from TD-30 |
| 12 | v2a.mkv 281.8-289.8 s | The first suggested tests |
| 13 | v2a.mkv 317.5-325.5 s | Percentages, then costs 2, 1 and 0 |
| 14 | v2a.mkv 388.5-398 s | Three tests compared: 14.1, 5.1, 4.5 |
| 15 | v2a.mkv 398-406 s | Approve this test is clicked |
| 16 | v2a.mkv 425.5-433 s, 0.85x speed | The five Jira items are listed |
| 17 | v2a.mkv 604-612 s | TD-42 with its subtasks |
| 18 | v2a.mkv 434.5-442.5 s | The agent menu with AIxLab Coordinator |
| 19 | v2a.mkv 468-476 s | The agent's first message |
| 20 | v2a.mkv 494-502 s | No is chosen, with a note and the made-up box |
| 21 | v2a.mkv 516-525 s | The Learning Card |
| 22 | v2a.mkv 529.7-534.7 s, 0.75x speed | Before and after percentages |
| 23 | v2a.mkv 539-548 s | Act now, 71 against 36.8 |
| 24 | v2a.mkv 581-590 s | The agent's answer |
| 25 | Title card | Title card |
| 26 | v2b.mkv 0.5-6 s, 0.8x speed | The product launch work item |
| 27 | a2.mkv 138-145.5 s | The decision card for the launch |
| 28 | a2.mkv 266-274 s | Two tests compared: 11.1 and 5.1 |
| 29 | v2b.mkv 49-57 s | The Learning Card for the launch |
| 30 | v2b.mkv 27-34 s | Not worth it: 2.2 points against 8 |
| 31 | v2b.mkv 11-16 s | Act now |
| 32 | v2b.mkv 98-108 s | Connected work with its sources |
| 33 | Title card | The list of what it is built on |
| 34 | Title card | Closing line, then the AIxLab name |

Rebuild: `node submission/video/edit-v2.mjs > build/video/edit-v2.json`, then `node submission/video/build.mjs build/video/edit-v2.json out.mp4`.
