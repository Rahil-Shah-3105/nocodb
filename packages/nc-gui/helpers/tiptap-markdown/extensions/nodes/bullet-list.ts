import { Node } from '@tiptap/core'
import type { MarkdownNodeSpec } from '../../types'
const logger = NcDebug.initLogger()

// TODO: Extend from tiptap extension
export const BulletList = Node.create<any, { markdown: MarkdownNodeSpec }>({
  name: 'bulletList',

  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize(state, node, parent, index) {
		logger.debug(`>>> Entering serialize(state=${state},node=${node},parent=${parent},index=${index})`);
          // Get the previous sibling node
          const previousNode = parent && index > 0 ? parent.child(index - 1) : null
		logger.debug(`serialize(state=${state},node=${node},parent=${parent},index=${index}): previousNode → ${previousNode}`);

          // Check if the previous node is a different type of list
          const isDifferentListType =
            previousNode && previousNode.type.name !== node.type.name && previousNode.type.name === 'taskList'

          // Add ` <br>\n\n ` if transitioning from a different list type
          if (isDifferentListType) {
            state.write('<br>\n\n ')
          }

          state.renderList(node, '  ', () => `${this.editor.storage.markdown.options.bulletListMarker || '-'} `)
		logger.debug(`<<< Exiting serialize(state=${state},node=${node},parent=${parent},index=${index})`);
        },

        parse: {
          // handled by markdown-it
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})
