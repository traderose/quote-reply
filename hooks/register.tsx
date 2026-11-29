import type { CommandRunResult, EngineInterface, Register } from 'claude-code'

import { findQuotedText, formatQuote, formatSelectionQuote, parseQuoteArgs } from './quote'

async function fillPrompt($: EngineInterface, quote: string): Promise<CommandRunResult> {
  const filled = await $.prompt.fill({ text: quote, mode: 'insert' })

  if (!filled.isFilled) {
    return { text: 'Could not write to the prompt box.', isTextDisplayOnly: true }
  }

  return { text: 'Quote added to the prompt box.', isTextDisplayOnly: true }
}

const TRANSCRIPT_ROWS_READ = 400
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

    return fillPrompt($, formatQuote(quotedText))
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const row = await next(e)
    const replyText = e.props.text

    if (replyText.trim() === '') {
      return row
    }

    const { Box, Button } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {row}
        <Box paddingLeft={2}>
          <Button
            key="reply"
            label="reply"
            onPress={() => {
              void $.prompt.fill({ text: formatQuote(replyText), mode: 'insert' })
            }}
          />
        </Box>
      </Box>
    )
  })
}
