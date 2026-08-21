import { Node } from '@tiptap/core'
import { childNodes } from '../../util/prosemirror'
import type { MarkdownNodeSpec } from '../../types'
const logger = NcDebug.initLogger()
import { HTMLNode } from './html'

export const Table = Node.create<any, { markdown: MarkdownNodeSpec }>({
  name: 'table',

  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize(state, node, parent) {
		logger.debug(`>>> Entering serialize(state=${state},node=${node},parent=${parent})`);
          if (!isMarkdownSerializable(node)) {
            HTMLNode.storage.markdown.serialize.call(this, state, node, parent)
            return
          }
          state.inTable = true
		logger.debug(`addStorage(): state.inTable → ${state.inTable}`);
          node.forEach((row, p, i) => {
			logger.debug(`serialize(state=${state},node=${node},parent=${parent}): state.inTable → ${state.inTable}`);
            state.write('| ')
            row.forEach((col, p, j) => {
              if (j) {
                state.write(' | ')
              }
              const cellContent = col.firstChild
              if (cellContent.textContent.trim()) {
                state.renderInline(cellContent)
              }
            })
            state.write(' |')
            state.ensureNewLine()
            if (!i) {
              const delimiterRow = Array.from({ length: row.childCount })
                .map(() => '---')
                .join(' | ')
              state.write(`| ${delimiterRow} |`)
              state.ensureNewLine()
            }
          })
          state.closeBlock(node)
          state.inTable = false
		logger.debug(`<<< Exiting serialize(state=${state},node=${node},parent=${parent})`);
        },
        parse: {
          // handled by markdown-it
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})

function hasSpan(node) {
logger.debug(`>>> Entering hasSpan(node=${node})`);
logger.debug(`<<< Exiting hasSpan(node=${node})`);
  return node.attrs.colspan > 1 || node.attrs.rowspan > 1
}

function isMarkdownSerializable(node) {
logger.debug(`>>> Entering isMarkdownSerializable(node=${node})`);
  const rows = childNodes(node)
  const firstRow = rows[0]
logger.debug(`isMarkdownSerializable(node=${node}): rows → ${rows}`);
  const bodyRows = rows.slice(1)

logger.debug(`isMarkdownSerializable(node=${node}): bodyRows → ${bodyRows}`);
  if (childNodes(firstRow).some((cell) => cell.type.name !== 'tableHeader' || hasSpan(cell) || cell.childCount > 1)) {
    return false
  }

  if (
    bodyRows.some((row) =>
      childNodes(row).some((cell) => cell.type.name === 'tableHeader' || hasSpan(cell) || cell.childCount > 1),
    )
  ) {
    return false
  }

logger.debug(`<<< Exiting isMarkdownSerializable(node=${node})`);
  return true
}
