const logger = NcDebug.initLogger()
import { Fragment } from '@tiptap/pm/model'
import { Node, getHTMLFromFragment } from '@tiptap/core'
import { elementFromString } from '../../util/dom'

// TODO: Extend from tiptap extension
export const HTMLNode = Node.create({
  name: 'markdownHTMLNode',
  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize(state, node, parent) {
		logger.debug(`>>> Entering serialize(state=${state},node=${node},parent=${parent})`);
          if (this.editor.storage.markdown.options.html) {
            state.write(serializeHTML(node, parent))
          } else {
            console.warn(`Tiptap Markdown: "${node.type.name}" node is only available in html mode`)
            state.write(`[${node.type.name}]`)
          }
          if (node.isBlock) {
            state.closeBlock(node)
          }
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

function serializeHTML(node, parent) {
logger.debug(`>>> Entering serializeHTML(node=${node},parent=${parent})`);
  const schema = node.type.schema
  const html = getHTMLFromFragment(Fragment.from(node), schema)

logger.debug(`serializeHTML(node=${node},parent=${parent}): html → ${html}`);
  if (node.isBlock && (parent instanceof Fragment || parent.type.name === schema.topNodeType.name)) {
    return formatBlock(html)
  }

logger.debug(`<<< Exiting serializeHTML(node=${node},parent=${parent})`);
  return html
}

/**
 * format html block as per the commonmark spec
 */
function formatBlock(html) {
logger.debug(`>>> Entering formatBlock(html=${html})`);
  const dom = elementFromString(html)
  const element = dom.firstElementChild
logger.debug(`formatBlock(html=${html}): dom → ${dom}`);

  element.innerHTML = element.innerHTML.trim() ? `\n${element.innerHTML}\n` : `\n`

logger.debug(`<<< Exiting formatBlock(html=${html})`);
  return element.outerHTML
}
