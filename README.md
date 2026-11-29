# quote-reply

Reply to a specific earlier message in Claude Code, the way you quote-reply in a chat app. The mod puts a `> ` quote in your prompt box and you type your answer under it.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install quote-reply --marketplace traderose/quote-reply
```

Answer `y` to add the marketplace, then pick a scope. From a shell: `claude plugin install quote-reply --marketplace traderose/quote-reply`.

## Use

| You want to quote | Do this |
|---|---|
| One or more lines you pick | Select them with the mouse, then run `/quote` |
| The latest Claude reply | `/quote` with nothing selected |
| An earlier reply | `/quote 3` for the third-latest |
| The latest tool output | `/quote tool`, or `/quote tool 2` for the one before |
| A reply on screen | Click the `reply` link under it (a plain click; cmd-click opens this page) |

A quote from a reply keeps its first 3 lines and ends in `…` where it is cut. A quote from a selection keeps every line you selected. Claude still sees the whole conversation, so the quote only has to show which part you mean.

Mouse selection and the `reply` link need fullscreen mode: run `/tui fullscreen` (and `/tui default` to go back). `/quote` with a number works in either mode.

## What it reads and sends

The mod sends nothing anywhere: it makes no network calls, runs no programs, writes no files and keeps nothing after the session.

| What | Claude Code call | Why |
|---|---|---|
| Reads the conversation | `$.session.messages` | `/quote` and `/quote tool` find the reply or tool output to quote, on your machine |
| Reads your mouse selection | `$.ui.selection` (Claude Code's own call, not another plugin's) | `/quote` quotes the lines you selected |
| Writes to your prompt box | `$.prompt.fill` | Puts the quote where you type; you decide whether to send it |
| Adds the `/quote` command | `$.command.register` | Its hook on `command.run` answers only its own `/quote` command and leaves every other command alone |
| Adds the `reply` link | `ui.render` on `AssistantMessage` | Draws a link under each reply and leaves the reply's text unchanged |

A quote reaches Claude only when you send the prompt yourself, as part of your own message.

## Development

The plugin itself is in `plugin/`, which is the folder to submit to the plugin directory. Tests are in `tests/`, outside the plugin, and run with `scripts/test.sh`.
