# AIxLab: source this from the project root to put project-local tools on PATH.
AIXLAB_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export PATH="$AIXLAB_ROOT/scripts/shims:$AIXLAB_ROOT/.tools/bin:$AIXLAB_ROOT/.tools/node_modules/.bin:$APPDATA/fnm/node-versions/v24.22.2/installation:$PATH"
export npm_config_cache="$AIXLAB_ROOT/.cache/npm"
export SECRETSPEC_PROVIDER=dotenv   # keep reference config in project-local .env

# Public address of the agent service. Override it to test another host.
export REMOTE_BASE_URL="${REMOTE_BASE_URL:-https://aixlab-agent.vercel.app}"
