# Test results (2026-12-22)

| Check | Result |
|---|---|
| App tests (`apps/forge`, `npm test`) | 82 pass |
| Agent service tests (`apps/remote-agent`, `npm test`) | 14 pass |
| Type checks and builds | pass |
| Live checks on the demo site | see PROJECT_STATE.md and `evidence/` |

## Benchmark
Synthetic scenarios, reproducible from fixed seeds with `npm run evaluate`. Full tables: `evidence/m12/benchmark.md`.

Each scenario has a hidden true world. Every method sees only the team's imperfect estimates and is scored in the true world, after paying for any test. "Points lost" is measured against a planner that knows the true numbers. Lower is better.

**Moderately wrong estimates, 1,000 scenarios per column**

| Method | Cheap tests (0 to 5 points) | Expensive tests (0 to 20 points) |
|---|---|---|
| AIxLab | 1.23 | 1.22 |
| Always act now | 2.39 | 1.58 |
| Lowest cost | 2.64 | 5.48 |
| Highest information gain | 3.25 | 10.30 |

**Against a language model planning alone** (qwen2.5:7b, run locally; the first 40 of the same scenarios per column)

| Method | Cheap tests | Expensive tests |
|---|---|---|
| AIxLab | 0.30 | 0.87 |
| Language model only | 9.25 | 12.38 |

## How to read this
- With exactly right estimates AIxLab loses 0 points **by construction**: its rule is optimal for its own model. Only the rows with wrong estimates say anything.
- With expensive tests and badly wrong estimates, AIxLab is not clearly better than always acting now (0.24 points, 95% range -0.03 to 0.51).
- "Lowest cost" and "highest information gain" always run a test. Much of AIxLab's lead over them comes from being able to say "act now". Removing that ability costs AIxLab 4.05 points with expensive tests.
- The language model is small. A larger one could do better. It was asked once per scenario, at temperature 0.
- An earlier run cut the model's answers short and made 36 of 80 unusable. It was discarded and repeated with room to finish; all 80 were usable.
- The scenarios fit AIxLab's assumptions: one true explanation, yes/no tests. Real decisions are messier.

## Reliability, tested in code with a simulated Jira
Two people approving at once create one set of work. A partial Jira failure resumes without duplicates. Repeated messages change nothing. Stale edits are rejected. People without access see nothing.
