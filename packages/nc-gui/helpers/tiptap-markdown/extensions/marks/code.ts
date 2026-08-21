import TiptapCode, { type CodeOptions } from '@tiptap/extension-code'
import { defaultMarkdownSerializer } from '@tiptap/pm/markdown'
import type { MarkdownMarkSpec } from '../../types'
const logger = NcDebug.initLogger()

export const Code = TiptapCode.extend<CodeOptions, { markdown: MarkdownMarkSpec }>({
  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize: defaultMarkdownSerializer.marks.code!,
        parse: {
          // handled by markdown-it
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})
