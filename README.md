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
| A reply on screen | Click the dim `reply` link under it (a plain click; cmd-click opens this page) |

A quote from a reply keeps its first 3 lines and ends in `…` where it is cut. A quote from a selection keeps every line you selected. Claude still sees the whole conversation, so the quote only has to show which part you mean.

Mouse selection and the `reply` link need fullscreen mode: run `/tui fullscreen` (and `/tui default` to go back). `/quote` with a number works in either mode.
