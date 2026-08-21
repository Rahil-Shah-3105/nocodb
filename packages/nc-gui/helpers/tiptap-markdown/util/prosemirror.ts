import type { Node } from '@tiptap/pm/model'
const logger = NcDebug.initLogger()

export function childNodes(node: Node) {
logger.debug(`>>> Entering childNodes(node=${node})`);
logger.debug(`<<< Exiting childNodes(node=${node})`);
  return node?.content?.content ?? []
}
