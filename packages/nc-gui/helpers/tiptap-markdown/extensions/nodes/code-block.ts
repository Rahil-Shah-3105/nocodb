import { Node } from '@tiptap/core'
import type { MarkdownNodeSpec } from '../../types'
const logger = NcDebug.initLogger()

// TODO: Extend from tiptap extension
export const CodeBlock = Node.create<any, { markdown: MarkdownNodeSpec }>({
  name: 'codeBlock',

  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize(state, node) {
		logger.debug(`>>> Entering serialize(state=${state},node=${node})`);
          state.write(`\`\`\`${node.attrs.language || ''}\n`)
          state.text(node.textContent, false)
          state.ensureNewLine()
          state.write('```')
          state.closeBlock(node)
		logger.debug(`<<< Exiting serialize(state=${state},node=${node})`);
        },
        parse: {
          setup(markdownit) {
			logger.debug(`>>> Entering setup(markdownit=${markdownit})`);
            markdownit.set({
              langPrefix: this.options.languageClassPrefix ?? 'language-',
            })
			logger.debug(`<<< Exiting setup(markdownit=${markdownit})`);
          },
          updateDOM(element) {
			logger.debug(`>>> Entering updateDOM(element=${element})`);
            element.innerHTML = element.innerHTML.replace(/\n<\/code><\/pre>/g, '</code></pre>')
			logger.debug(`<<< Exiting updateDOM(element=${element})`);
          },
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})
