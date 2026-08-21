import { Node } from '@tiptap/core'
import { escapeHTML } from '../../util/dom'
import type { MarkdownNodeSpec } from '../../types'
const logger = NcDebug.initLogger()

// TODO: Extend from tiptap extension
export const Text = Node.create<any, { markdown: MarkdownNodeSpec }>({
  name: 'text',

  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize(state, node) {
		logger.debug(`>>> Entering serialize(state=${state},node=${node})`);
          state.text(escapeHTML(node.text))
        },
        parse: {
          // handled by markdown-it
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})
