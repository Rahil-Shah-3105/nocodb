import TiptapHardBreak, { type HardBreakOptions } from '@tiptap/extension-hard-break'
import type { MarkdownNodeSpec } from '../../types'
const logger = NcDebug.initLogger()
import { HTMLNode } from './html'

export const HardBreak = TiptapHardBreak.extend<HardBreakOptions, { markdown: MarkdownNodeSpec }>({
  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize(state, node, parent, index) {
		logger.debug(`>>> Entering serialize(state=${state},node=${node},parent=${parent},index=${index})`);
          for (let i = index + 1; i < parent.childCount; i++) {
            if (parent.child(i).type !== node.type) {
              state.write(state?.inTable ? HTMLNode.storage.markdown.serialize.call(this, state, node, parent) : '<br>')
              return
            }
          }
		logger.debug(`<<< Exiting serialize(state=${state},node=${node},parent=${parent},index=${index})`);
        },
        parse: {
          // handled by markdown-it
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
  addKeyboardShortcuts() {
	logger.debug('>>> Entering addKeyboardShortcuts()');
    return {
      'Shift-Enter': () => {
        const did = this.editor.commands.setHardBreak()

		logger.debug(`addKeyboardShortcuts(): did → ${did}`);
        // Only scroll if hard break was inserted
        if (did) {
          requestAnimationFrame(() => {
            this.editor.view.dispatch(this.editor.state.tr.scrollIntoView())
          })
        }

        return true
      },
      // 'Mod-Enter' is intentionally omitted
    }
	logger.debug('<<< Exiting addKeyboardShortcuts()');
  },
})
