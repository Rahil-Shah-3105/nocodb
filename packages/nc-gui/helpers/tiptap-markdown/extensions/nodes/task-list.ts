import taskListPlugin from 'markdown-it-task-lists'
import { Node } from '@tiptap/core'
import type { MarkdownNodeSpec } from '../../types'
const logger = NcDebug.initLogger()
import { BulletList } from './bullet-list'

// TODO: Extend from tiptap extension
export const TaskList = Node.create<any, { markdown: MarkdownNodeSpec }>({
  name: 'taskList',

  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize(state: any, node: any, parent: any, index: number) {
		logger.debug(`>>> Entering serialize(state=${state},node=${node},parent=${parent},index=${index})`);
          // Get the previous sibling node
          const previousNode = parent && index > 0 ? parent.child(index - 1) : null
		logger.debug(`serialize(state=${state},node=${node},parent=${parent},index=${index}): previousNode → ${previousNode}`);

          // Check if the previous node is a different type of list
          const isDifferentListType =
            previousNode && previousNode.type.name !== node.type.name && previousNode.type.name === 'bulletList'
          // Add ` <br>\n\n ` if transitioning from a different list type
          if (isDifferentListType) {
            state.write('<br>\n\n ')
          }

          // Use BulletList's serialize logic
		logger.debug(`<<< Exiting serialize(state=${state},node=${node},parent=${parent},index=${index})`);
          return BulletList.storage.markdown.serialize.call(this, state, node, parent, index)
        },

        parse: {
          setup(markdownit) {
			logger.debug(`>>> Entering setup(markdownit=${markdownit})`);
            markdownit.use(taskListPlugin)
			logger.debug(`<<< Exiting setup(markdownit=${markdownit})`);
          },
          updateDOM(element) {
			logger.debug(`>>> Entering updateDOM(element=${element})`);
            ;[...element.querySelectorAll('.contains-task-list')].forEach((list) => {
              list.setAttribute('data-type', 'taskList')
            })
			logger.debug(`<<< Exiting updateDOM(element=${element})`);
          },
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})
