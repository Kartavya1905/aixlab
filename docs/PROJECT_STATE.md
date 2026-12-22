# Project state (updated 2026-12-22)

- PROJECT_ROOT: `C:\Users\karta\Downloads\Claude Work\aixlab`
- **Milestone 0: BLOCKED on Forge login** (owner action)
- Deadline: Codegeist closes 2026-12-22 12:00 pm PT. Owner decision: ignore the time limit, do what is best for the project.

## Milestone 0
- [x] Tools verified (see SETUP.md)
- [x] Reference cloned at `5bddc12` (2026-12-03); build passes; 64/64 unit tests; 6/6 script test files
- [x] Chrome: Devpost registered; Atlassian developer console signed in, no apps yet
- [ ] `forge login` (owner), then `forge site provision`
- [ ] Verify Jira, Confluence, Rovo on the site
- [ ] Register, tunnel, deploy, install the reference; run it from a Jira issue (assignment, FIT, input-required, streaming, cancel, complete)

## Verified facts
- Demo site: free, 90 days, one active per account; install with `forge install --demo-site`.
- Judging needs a Forge installation link, a public YouTube video under 5 minutes, and setup instructions.
- One grand prize plus one bonus prize at most per submission.
- Reference `rovo:agentConnector`: A2A 1.0 over JSON-RPC, `productContexts: [jira]`, runtime `nodejs24.x`.

## Constraints
- Zero budget: free or local resources only.
- Port 3000 (used by the reference remote) may be taken by another local project; check before starting.
- Always call Forge through `scripts/env.sh` (Git Bash) or `scripts/forge.cmd`: bare `forge` in Git Bash deletes the saved login (whoami.exe mismatch).
