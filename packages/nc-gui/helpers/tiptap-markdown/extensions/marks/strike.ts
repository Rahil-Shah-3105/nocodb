import TiptapStrike, { type StrikeOptions } from '@tiptap/extension-strike'
import { markInputRule, markPasteRule } from '@tiptap/core'
import type { MarkdownMarkSpec } from '../../types'
const logger = NcDebug.initLogger()

/**
 * Matches a strike to a ~strike~ on input.
 */
export const inputSingleTildeRegex = /(?:^|\s)(~(?!\s+~)([^~]+)~(?!\s+~))$/

/**
 * Matches a strike to a ~strike~ on paste.
 */
export const pasteSingleTildeRegex = /(?:^|\s)(~(?!\s+~)([^~]+)~(?!\s+~))/g

export const Strike = TiptapStrike.extend<StrikeOptions, { markdown: MarkdownMarkSpec }>({
  addInputRules() {
	logger.debug('>>> Entering addInputRules()');
    return [
      ...(this.parent?.() ?? []),
      markInputRule({
        find: inputSingleTildeRegex,
        type: this.type,
      }),
    ]
	logger.debug('<<< Exiting addInputRules()');
  },

  addPasteRules() {
	logger.debug('>>> Entering addPasteRules()');
    return [
      ...(this.parent?.() ?? []),
      markPasteRule({
        find: pasteSingleTildeRegex,
        type: this.type,
      }),
    ]
	logger.debug('<<< Exiting addPasteRules()');
  },
  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize: { open: '~', close: '~', mixable: true, expelEnclosingWhitespace: true },
        parse: {
          // handled by markdown-it
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})
