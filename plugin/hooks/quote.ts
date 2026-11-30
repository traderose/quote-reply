import type { SessionMessage } from 'claude-code'

const QUOTED_LINE_LIMIT = 3
const QUOTED_LINE_WIDTH = 160
const ELLIPSIS = '…'
const CODE_FENCE_LINE = /^\s*(```|~~~)/
const HEADING_MARK = /^(\s*)#{1,6}\s+/

export type QuoteTarget =
  | { kind: 'reply'; position: number }
  | { kind: 'tool'; position: number }

/**
 * Reads `/quote` arguments: "" or "3" for the Nth-latest reply,
 * "tool" or "tool 2" for the Nth-latest tool output.
 *
 * @param args everything typed after `/quote`
 * @returns the target, or undefined when the arguments do not parse
 */
export function parseQuoteArgs(args: string): QuoteTarget | undefined {
  const words = args.trim().split(/\s+/).filter(word => word !== '')
  const isTool = words[0] === 'tool'
  const positionWords = isTool ? words.slice(1) : words

  if (positionWords.length > 1) {
    return undefined
  }

  const positionText = positionWords[0] ?? '1'
  const isWholeNumber = /^[1-9][0-9]*$/.test(positionText)

  if (!isWholeNumber) {
    return undefined
  }

  const position = Number(positionText)

  return isTool ? { kind: 'tool', position } : { kind: 'reply', position }
}

/**
 * Turns a reply into a quote block. A reply's Markdown is drawn on screen
 * without its code fences and heading marks, so the quote leaves them out too.
 */
export function formatReplyQuote(replyText: string): string {
  const shownText = replyText
    .split('\n')
    .filter(line => !CODE_FENCE_LINE.test(line))
    .map(line => line.replace(HEADING_MARK, '$1'))
    .join('\n')

  return formatQuote(shownText)
}

/**
 * Turns text into a quote block as it is: its first 3 non-empty lines, each
 * prefixed "> ", long lines and a longer text cut with an ellipsis, and a
 * blank line after it so the reply is typed underneath. Tool output is quoted
 * this way, so a shell comment keeps its "#".
 */
export function formatQuote(text: string): string {
  const lines = text
    .split('\n')
    .map(line => line.trimEnd())
    .filter(line => line.trim() !== '')
  const keptLines = lines.slice(0, QUOTED_LINE_LIMIT).map(cutLongLine)
  const isCut = lines.length > QUOTED_LINE_LIMIT

  if (isCut) {
    const lastIndex = keptLines.length - 1
    const lastLine = keptLines[lastIndex] ?? ''
    keptLines[lastIndex] = lastLine.endsWith(ELLIPSIS) ? lastLine : `${lastLine} ${ELLIPSIS}`
  }

  return `${keptLines.map(line => `> ${line}`).join('\n')}\n\n`
}

/**
 * Turns text the person selected into a quote block, every non-empty line
 * kept: they chose the lines, so nothing is cut.
 */
export function formatSelectionQuote(selectedText: string): string {
  const lines = selectedText
    .split('\n')
    .map(line => line.trimEnd())
    .filter(line => line.trim() !== '')

  return `${lines.map(line => `> ${line.trimStart()}`).join('\n')}\n\n`
}

function cutLongLine(line: string): string {
  if (line.length <= QUOTED_LINE_WIDTH) {
    return line
  }

  return `${line.slice(0, QUOTED_LINE_WIDTH).trimEnd()}${ELLIPSIS}`
}

/**
 * Finds the text to quote in the transcript rows, newest first.
 *
 * @param messages the session's rows, oldest first
 * @param target which reply or tool output, counted back from the newest
 * @returns the text, or undefined when there are fewer than `position`
 */
export function findQuotedText(
  messages: readonly SessionMessage[],
  target: QuoteTarget,
): string | undefined {
  const candidates =
    target.kind === 'reply' ? collectReplyTexts(messages) : collectToolOutputs(messages)

  return candidates.at(-target.position)
}

function collectReplyTexts(messages: readonly SessionMessage[]): string[] {
  return messages
    .filter(message => message.role === 'assistant' && message.text.trim() !== '')
    .map(message => message.text)
}

function collectToolOutputs(messages: readonly SessionMessage[]): string[] {
  return messages
    .filter(message => message.role === 'assistant')
    .flatMap(message => message.toolUses)
    .map(toolUse => toolUse.text ?? '')
    .filter(output => output.trim() !== '')
}
