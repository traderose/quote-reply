# Changelog

## 0.1.6 (30 Nov 2026)

- A reply quote leaves out code fence lines and heading marks, as the screen shows the reply without them.
- A `reply` link click that cannot write to the prompt box shows a toast, as `/quote` already did in its output.
- The README states the requirement (Claude Code with mods, tested with 2.1.332) and that a selection counts until your next prompt or command.
- `scripts/check.sh` runs validation, the type check and the tests; tests cover the usage message, a missing reply, a refused transcript read and a refused prompt fill.

## 0.1.5 and earlier (29 Nov 2026)

- `/quote`, `/quote N`, `/quote tool [N]` and mouse-selection quoting.
- A `reply` link under each reply, drawn at full brightness, clickable in both terminal modes.
- The plugin moved into `plugin/` and the tests into `tests/`, as the plugin directory requires.
- The README says what the mod reads, writes and sends.
