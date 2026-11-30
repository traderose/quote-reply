#!/bin/sh
# Runs every check before a release: the manifest and module validation, the
# type check of the plugin and the tests, and the tests.
#
# The type check needs the API types that Claude Code writes into
# plugin/.claude-plugin/types/ when a session loads the plugin from this folder.
# They are generated, so they are not in git. To write them, run once:
#   claude --plugin-dir plugin
# and quit the session.
set -eu

repo_root=$(cd "$(dirname "$0")/.." && pwd)
types_config="$repo_root/plugin/.claude-plugin/types/tsconfig.json"

claude plugin validate "$repo_root/plugin"

if [ ! -f "$types_config" ]; then
  echo "No API types in plugin/.claude-plugin/types/. Run 'claude --plugin-dir plugin' once in $repo_root, quit it, then run this again." >&2
  exit 1
fi

tsc -p "$repo_root/plugin" --noEmit
tsc -p "$repo_root/tests" --noEmit
echo "Type check passed"

sh "$repo_root/scripts/test.sh"
