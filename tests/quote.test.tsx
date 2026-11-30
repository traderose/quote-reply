import type { SessionMessage } from 'claude-code'
import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { findQuotedText, formatQuote, formatReplyQuote, parseQuoteArgs } from '../plugin/hooks/quote'

const TRANSCRIPT: SessionMessage[] = [
  { role: 'user', text: 'check the router', toolUses: [] },
  {
    role: 'assistant',
    text: 'First reply',
    toolUses: [{ tool_use_id: 't-rows: 12', tool: 'Bash', input: {}, text: 'rows: 12' }],
  },
  { role: 'assistant', text: '', toolUses: [{ tool_use_id: 't-done in 3s', tool: 'Bash', input: {}, text: 'done in 3s' }] },
  { role: 'assistant', text: 'Second reply', toolUses: [] },
]

test('arguments pick a reply or a tool output', async () => {
  expect(parseQuoteArgs('')).toEqual({ kind: 'reply', position: 1 })
  expect(parseQuoteArgs(' 3 ')).toEqual({ kind: 'reply', position: 3 })
  expect(parseQuoteArgs('tool')).toEqual({ kind: 'tool', position: 1 })
  expect(parseQuoteArgs('tool 2')).toEqual({ kind: 'tool', position: 2 })
  expect(parseQuoteArgs('0')).toBe(undefined)
  expect(parseQuoteArgs('abc')).toBe(undefined)
  expect(parseQuoteArgs('2 3')).toBe(undefined)
})

test('a quote keeps the first 3 non-empty lines and marks the cut', async () => {
  const quote = formatQuote('line one\n\nline two\nline three\nline four')

  expect(quote).toBe('> line one\n> line two\n> line three …\n\n')
  expect(formatQuote('only line')).toBe('> only line\n\n')
  expect(formatQuote('x'.repeat(200))).toBe(`> ${'x'.repeat(160)}…\n\n`)
})

test('a reply quote leaves out code fence lines and heading marks', async () => {
  const replyWithMarkdown = '## Plan\n\n```ts\nconst limit = 3\n```\nDone'

  expect(formatReplyQuote(replyWithMarkdown)).toBe('> Plan\n> const limit = 3\n> Done\n\n')
  expect(formatReplyQuote('~~~\nplain text\n~~~')).toBe('> plain text\n\n')
  expect(formatReplyQuote('#hashtag stays')).toBe('> #hashtag stays\n\n')
})

test('a tool output quote keeps lines that look like Markdown', async () => {
  expect(formatQuote('# shell comment\n```')).toBe('> # shell comment\n> ```\n\n')
})

test('/quote on a Markdown reply quotes it as the screen shows it', async ($, on) => {
  const transcriptWithMarkdown: SessionMessage[] = [
    { role: 'assistant', text: '## Plan\n```sh\nmake test\n```', toolUses: [] },
  ]
  const { filledTexts } = await runQuoteCommand($, on, '1', { messages: transcriptWithMarkdown })

  expect(filledTexts).toEqual(['> Plan\n> make test\n\n'])
})

test('/quote tool keeps a shell comment in the tool output', async ($, on) => {
  const transcriptWithComment: SessionMessage[] = [
    {
      role: 'assistant',
      text: '',
      toolUses: [{ tool_use_id: 't-1', tool: 'Bash', input: {}, text: '# backup job\nrsync done' }],
    },
  ]
  const { filledTexts } = await runQuoteCommand($, on, 'tool', { messages: transcriptWithComment })

  expect(filledTexts).toEqual(['> # backup job\n> rsync done\n\n'])
})

test('replies and tool outputs are counted back from the newest', async () => {
  expect(findQuotedText(TRANSCRIPT, { kind: 'reply', position: 1 })).toBe('Second reply')
  expect(findQuotedText(TRANSCRIPT, { kind: 'reply', position: 2 })).toBe('First reply')
  expect(findQuotedText(TRANSCRIPT, { kind: 'reply', position: 3 })).toBe(undefined)
  expect(findQuotedText(TRANSCRIPT, { kind: 'tool', position: 1 })).toBe('done in 3s')
  expect(findQuotedText(TRANSCRIPT, { kind: 'tool', position: 2 })).toBe('rows: 12')
})

test('/quote 2 puts the second-latest reply in the prompt box', async ($, on) => {
  const filledTexts: string[] = []
  on('command.register', () => ({ value: { command: 'quote' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.messages', () => ({ value: TRANSCRIPT }))
  on('prompt.fill', (_, e) => {
    filledTexts.push(e.text)

    return { isFilled: true, text: e.text, cursor: e.text.length }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const result = await $.command.run({
    command: 'quote',
    args: '2',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 120 },
  })

  expect(filledTexts).toEqual(['> First reply\n\n'])
  expect(result.text).toBe('Quote added to the prompt box.')
})

test('/quote with a mouse selection quotes exactly the selected lines', async ($, on) => {
  const filledTexts: string[] = []
  on('command.register', () => ({ value: { command: 'quote' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.messages', () => ({ value: TRANSCRIPT }))
  on('ui.selection', () => ({ value: { text: '  - link A: 40%\n\n  - link B: 75%' } }))
  on('prompt.fill', (_, e) => {
    filledTexts.push(e.text)

    return { isFilled: true, text: e.text, cursor: e.text.length }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.command.run({
    command: 'quote',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 120 },
  })

  expect(filledTexts).toEqual(['> - link A: 40%\n> - link B: 75%\n\n'])
})

async function runQuoteCommand(
  $: Parameters<TestBody>[0],
  on: Parameters<TestBody>[1],
  commandArgs: string,
  options: { messages?: unknown; isFillAccepted?: boolean } = {},
) {
  const filledTexts: string[] = []
  on('command.register', () => ({ value: { command: 'quote' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.messages', () => ({ value: (options.messages ?? TRANSCRIPT) as SessionMessage[] }))
  on('prompt.fill', (_, e) => {
    filledTexts.push(e.text)

    if (options.isFillAccepted === false) {
      return { isFilled: false, reason: 'the prompt box is busy' }
    }

    return { isFilled: true, text: e.text, cursor: e.text.length }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const result = await $.command.run({
    command: 'quote',
    args: commandArgs,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 120 },
  })

  return { filledTexts, result }
}

test('/quote with arguments it cannot read shows the usage and fills nothing', async ($, on) => {
  const { filledTexts, result } = await runQuoteCommand($, on, 'abc')

  expect(filledTexts).toEqual([])
  expect(result.text).toBe(
    'Usage: /quote (your mouse selection, else the last reply), /quote 3 (third-latest reply), /quote tool (last tool output), /quote tool 2',
  )
})

test('/quote past the oldest reply says so and fills nothing', async ($, on) => {
  const { filledTexts, result } = await runQuoteCommand($, on, '5')

  expect(filledTexts).toEqual([])
  expect(result.text).toBe('No reply number 5 in the last 400 messages.')
})

test('/quote tool when the transcript cannot be read says so and fills nothing', async ($, on) => {
  const { filledTexts, result } = await runQuoteCommand($, on, 'tool', {
    messages: { deny: 'a compaction is still landing' },
  })

  expect(filledTexts).toEqual([])
  expect(result.text).toBe('No tool output number 1 in the last 400 messages.')
})

test('/quote says so when the prompt box does not take the quote', async ($, on) => {
  const { result } = await runQuoteCommand($, on, '1', { isFillAccepted: false })

  expect(result.text).toBe('Could not write to the prompt box.')
})

test('clicking the reply link under a reply puts that reply in the prompt box', async ($, on) => {
  const filledTexts: string[] = []
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>engine row</Text>
  })
  on('prompt.fill', (_, e) => {
    filledTexts.push(e.text)

    return { isFilled: true, text: e.text, cursor: e.text.length }
  })

  const ui = await $.ui.mount({
    plugin: 'quote-reply',
    component: 'AssistantMessage',
    requestId: 'message-1',
    surface: 'terminal',
    props: { text: 'Line one\nLine two', isFirstOfReply: true },
  })

  expect((await ui.find({ type: 'Markdown' }))?.props.text).toBe('[reply](https://github.com/traderose/quote-reply#use)')
  await ui.press({ key: 'reply', link: { href: 'https://github.com/traderose/quote-reply#use' } })
  expect(filledTexts).toEqual(['> Line one\n> Line two\n\n'])
  await ui.unmount()
})

test('a reply link click that the prompt box does not take shows a toast', async ($, on) => {
  const toastTexts: string[] = []
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>engine row</Text>
  })
  on('prompt.fill', () => ({ isFilled: false, reason: 'the prompt box is busy' }))
  on('ui.toast', (_, e) => {
    toastTexts.push(e.text)

    return { value: undefined }
  })

  const ui = await $.ui.mount({
    plugin: 'quote-reply',
    component: 'AssistantMessage',
    requestId: 'message-1',
    surface: 'terminal',
    props: { text: 'Line one', isFirstOfReply: true },
  })

  await ui.press({ key: 'reply', link: { href: 'https://github.com/traderose/quote-reply#use' } })
  expect(toastTexts).toEqual(['Could not write to the prompt box.'])
  await ui.unmount()
})
