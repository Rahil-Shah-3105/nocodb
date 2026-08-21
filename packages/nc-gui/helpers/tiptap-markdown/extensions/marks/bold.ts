import { Mark } from '@tiptap/core'
import { defaultMarkdownSerializer } from '@tiptap/pm/markdown'
import type { MarkdownMarkSpec } from '../../types'
const logger = NcDebug.initLogger()

// TODO: Extend from tiptap extension
export const Bold = Mark.create<any, { markdown: MarkdownMarkSpec }>({
  name: 'bold',
  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize: defaultMarkdownSerializer.marks.strong!,
        parse: {
          // handled by markdown-it
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})
