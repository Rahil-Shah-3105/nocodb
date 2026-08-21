import { Node } from '@tiptap/core'
import { defaultMarkdownSerializer } from '@tiptap/pm/markdown'
import type { MarkdownNodeSpec } from '../../types'
const logger = NcDebug.initLogger()

// TODO: Extend from tiptap extension
export const Heading = Node.create<any, { markdown: MarkdownNodeSpec }>({
  name: 'heading',

  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize: defaultMarkdownSerializer.nodes.heading!,
        parse: {
          // handled by markdown-it
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})
