# quote-reply

Reply to a specific earlier message in Claude Code, the way you quote-reply in a chat app. The mod puts a `> ` quote in your prompt box and you type your answer under it.

![Clicking reply under a Claude reply quotes it; selecting two lines with the mouse and running /quote quotes just those lines](docs/demo-mouse.gif)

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

Everything here works in both the default and the fullscreen terminal mode. A selection counts until your next prompt or command has run; after that, `/quote` quotes the latest reply again. A quote leaves out code fence lines and heading marks, as the screen shows the reply without them.

## Requirements

Claude Code with mods (function hooks). The mod API is early access and can change between Claude Code releases. This version is tested with Claude Code 2.1.332.

## What the mod sends and where

The mod sends nothing, to nowhere. It makes no network calls, starts no processes, writes no files and stores nothing, in this session or after it. The only place it puts text is your own prompt box in Claude Code (`prompt.fill`), and that text goes to Claude only if you send the prompt yourself, as part of your own message.

## What it reads

| Data | Call | Where in the code | Used for |
|---|---|---|---|
| Your mouse selection in the transcript | `ui.selection` | `hooks/register.tsx`, line 35 | `/quote` with no argument quotes the lines you selected |
| The conversation so far | `session.messages` | `hooks/register.tsx`, `/quote` handler | `/quote N` and `/quote tool N` find the reply or tool output to quote |
| The text of a reply on screen | `AssistantMessage` props | `hooks/register.tsx`, `reply` link | Clicking `reply` quotes that reply |

What it reads stays in the mod's memory for that one command or click, goes only into your prompt box, and is never sent anywhere.

## The calls this mod makes

All of them are Claude Code's own mod API. None comes from another plugin, and the mod depends on no other plugin.

- `ui.selection` (line 35): returns the text you last selected with the mouse in Claude Code's transcript. It only reads; it sends nothing and changes nothing.
- `session.messages`: returns the conversation so far, from the current session on your machine. It only reads.
- `prompt.fill`: puts text into your prompt box at the cursor. It doesn't send the prompt.
- `command.register`: adds the `/quote` command.
- `ui.resolve`: gives the elements used to draw the `reply` link.

## What its hooks do

- `command.run` (line 34): runs only for the mod's own `/quote` command. It answers that command itself and never sees, changes or blocks any other command, including another plugin's call to `command.run`.
- `session.start`: registers the `/quote` command when a session starts, then lets the session start as normal.
- `ui.render` on `AssistantMessage`: draws each Claude reply as Claude Code would, then adds a `reply` link under it. It doesn't change the reply's text.

## Development

The plugin itself is in `plugin/`, which is the folder to submit to the plugin directory. Tests are in `tests/`, outside the plugin, and run with `scripts/test.sh`. Before a release, `scripts/check.sh` runs the validation, the type check and the tests. The type check needs the API types Claude Code writes into `plugin/.claude-plugin/types/` the first time you run `claude --plugin-dir plugin` in this folder; they are generated, so git ignores them.
