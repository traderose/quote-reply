#!/bin/sh
# Runs the mod's tests. The plugin directory refuses test files inside the plugin
# folder, and `claude plugin test` only runs tests inside a mod's folder, so the
# tests live in tests/ and run against a temporary copy of plugin/.
set -eu

repo_root=$(cd "$(dirname "$0")/.." && pwd)
work_dir=$(mktemp -d)
trap 'rm -rf "$work_dir"' EXIT

cp -R "$repo_root/plugin/." "$work_dir/"
for test_file in "$repo_root"/tests/*.test.ts*; do
  sed "s|'../plugin/hooks/|'./|" "$test_file" > "$work_dir/hooks/$(basename "$test_file")"
done

claude plugin test "$work_dir"
