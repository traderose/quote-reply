import type { CommandRunResult, EngineInterface, Register } from 'claude-code'

import { findQuotedText, formatQuote, formatReplyQuote, formatSelectionQuote, parseQuoteArgs } from './quote'

const FILL_REFUSED_TEXT = 'Could not write to the prompt box.'

async function fillPrompt($: EngineInterface, quote: string): Promise<CommandRunResult> {
  const filled = await $.prompt.fill({ text: quote, mode: 'insert' })

  if (!filled.isFilled) {
    return { text: FILL_REFUSED_TEXT, isTextDisplayOnly: true }
  }

  return { text: 'Quote added to the prompt box.', isTextDisplayOnly: true }
}

// A link press has no command output to answer in, so a refused fill is shown as a toast.
async function fillPromptFromLink($: EngineInterface, quote: string): Promise<void> {
  const filled = await $.prompt.fill({ text: quote, mode: 'insert' })

  if (!filled.isFilled) {
    $.ui.toast(FILL_REFUSED_TEXT)
  }
}

const TRANSCRIPT_ROWS_READ = 400
// The fullscreen terminal delivers a plain click inside a transcript row only to a
// Markdown link, not to a Button. A ctrl or cmd click still opens the href, so it
// points at the usage notes.
const REPLY_LINK_HREF = 'https://github.com/traderose/quote-reply#use'
const REPLY_LINK_MARKDOWN = `[reply](${REPLY_LINK_HREF})`
const USAGE =
  'Usage: /quote (your mouse selection, else the last reply), /quote 3 (third-latest reply), /quote tool (last tool output), /quote tool 2'

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'quote',
      description: 'Quote an earlier reply or tool output into the prompt box: /quote [N] or /quote tool [N]',
    })

    return next(e)
  })

  on('command.run', { command: 'quote' }, async ($, e) => {
    const selection = e.args.trim() === '' ? await $.ui.selection() : undefined
    const selectedText = selection?.text ?? ''

    if (selectedText.trim() !== '') {
      return fillPrompt($, formatSelectionQuote(selectedText))
    }

    const target = parseQuoteArgs(e.args)

    if (target === undefined) {
      return { text: USAGE, isTextDisplayOnly: true }
    }

    const messages = await $.session.messages({ last: TRANSCRIPT_ROWS_READ })
    const quotedText = 'deny' in messages ? undefined : findQuotedText(messages, target)

    if (quotedText === undefined) {
      const what = target.kind === 'reply' ? 'reply' : 'tool output'

      return { text: `No ${what} number ${target.position} in the last ${TRANSCRIPT_ROWS_READ} messages.`, isTextDisplayOnly: true }
    }

    const quote = target.kind === 'reply' ? formatReplyQuote(quotedText) : formatQuote(quotedText)

    return fillPrompt($, quote)
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const row = await next(e)
    const replyText = e.props.text

    if (replyText.trim() === '') {
      return row
    }

    const { Box, Markdown } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {row}
        <Box paddingLeft={2}>
          <Markdown
            key="reply"
            text={REPLY_LINK_MARKDOWN}
            pressableLinks={[REPLY_LINK_HREF]}
            onLinkPress={() => fillPromptFromLink($, formatReplyQuote(replyText))}
          />
        </Box>
      </Box>
    )
  })
}
