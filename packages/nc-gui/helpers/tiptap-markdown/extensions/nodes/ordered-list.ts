import { Node } from '@tiptap/core'
import type { MarkdownNodeSpec } from '../../types'
const logger = NcDebug.initLogger()

// TODO: Extend from tiptap extension
export const OrderedList = Node.create<any, { markdown: MarkdownNodeSpec }>({
  name: 'orderedList',

  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize(state, node, parent, index) {
		logger.debug(`>>> Entering serialize(state=${state},node=${node},parent=${parent},index=${index})`);
          const start = node.attrs.start || 1
          const maxW = String(start + node.childCount - 1).length
		logger.debug(`serialize(state=${state},node=${node},parent=${parent},index=${index}): maxW → ${maxW}`);
          const space = state.repeat(' ', maxW + 2)
          const adjacentIndex = findIndexOfAdjacentNode(node, parent, index)
          const separator = adjacentIndex % 2 ? ') ' : '. '
          state.renderList(node, space, (i) => {
		logger.debug(`serialize(state=${state},node=${node},parent=${parent},index=${index}): space → ${space}`);
		logger.debug(`serialize(state=${state},node=${node},parent=${parent},index=${index}): adjacentIndex → ${adjacentIndex}`);
		logger.debug(`serialize(state=${state},node=${node},parent=${parent},index=${index}): separator → ${separator}`);
            const nStr = String(start + i)
			logger.debug(`<<< Exiting serialize(state=${state},node=${node},parent=${parent},index=${index})`);
            return state.repeat(' ', maxW - nStr.length) + nStr + separator
          })
        },
        parse: {
          // handled by markdown-it
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})

function findIndexOfAdjacentNode(node, parent, index) {
logger.debug(`>>> Entering findIndexOfAdjacentNode(node=${node},parent=${parent},index=${index})`);
  let i = 0
  for (; index - i > 0; i++) {
    if (parent.child(index - i - 1).type.name !== node.type.name) {
      break
    }
  }
logger.debug(`<<< Exiting findIndexOfAdjacentNode(node=${node},parent=${parent},index=${index})`);
  return i
}
