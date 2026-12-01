#!/usr/bin/env bash
# Daily update: fetch new posts, parse them with the configured models, export, back up the
# database and deploy.
# Run by launchd (see scripts/install-daily.sh); logs go to ~/Library/Logs/hackerjobs.log.
set -euo pipefail

repo_root="$(cd "$(dirname "$0")/.." && pwd)"
# launchd starts with a minimal PATH.
export PATH="$HOME/.local/bin:$HOME/.bun/bin:$HOME/.lmstudio/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
cd "$repo_root"
# Keep the Mac from idle-sleeping until this script exits; asleep, a run crawls along in dark wakes.
caffeinate -i -w $$ &

echo "== $(date -u +%Y-%m-%dT%H:%M:%SZ) daily update"
# launchd doesn't load the shell profile, so the Anthropic key comes from the login Keychain.
# Without it, Haiku is skipped and the local models parse instead.
if key="$(security find-generic-password -s hackerjobs-anthropic -w 2>/dev/null)"; then
  export ANTHROPIC_API_KEY="$key"
fi
lms server start
# Free the model's memory afterwards, whether or not the sync succeeds.
trap 'lms unload --all >/dev/null 2>&1 || true' EXIT
uv run hackerjobs sync
# A failed backup should not hold back the site; the job still exits non-zero to flag it.
status=0
"$repo_root/scripts/backup.sh" || { echo "== backup failed, deploying anyway" >&2; status=1; }
"$repo_root/scripts/deploy.sh"
echo "== done"
exit "$status"
