# Setup

All tools are project-local; nothing is installed globally.

| Tool | Version | Location |
|---|---|---|
| Node.js / npm | 24.22.2 / 11.19.1 | existing fnm install |
| Git | 2.53.0 | system |
| Forge CLI | 16.2.0 | `.tools/node_modules` |
| cloudflared | 2026.12.2 | `.tools/node_modules` |
| yq | 4.55.1 (checksum verified) | `.tools/bin` |
| secretspec | shim | `scripts/shims/secretspec` (upstream has no Windows CLI) |

## Recreate

1. `npm --prefix .tools i @forge/cli@16.2.0 cloudflared`, and put yq in `.tools/bin/yq.exe`.
2. `git clone https://github.com/atlassian-labs/explore-forge-remote-agent reference/explore-forge-remote-agent`, then check out `5bddc125bb22d4b8f97e12d78029a0fbcb06ca68`.
3. In Git Bash: `source scripts/env.sh`; in the reference folder: `npm ci && npm run tools:check && npm run build && npm test && npm run test:scripts`.

## Forge access

From PowerShell in the project root: `.\scripts\forge.cmd login`, then `.\scripts\forge.cmd site provision`.
The Forge CLI keeps its credentials in the OS credential store and its settings in the user profile (outside the project).

## Reference (Apache-2.0, unmodified)

A scenario simulator with in-memory task storage: tasks are lost on restart, and replies come from YAML scenarios. It is reference only; AIxLab must not depend on it.
