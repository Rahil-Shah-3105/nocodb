import { Fragment } from '@tiptap/pm/model'
import { Mark, getHTMLFromFragment } from '@tiptap/core'
import type { MarkdownMarkSpec } from '../../types'
const logger = NcDebug.initLogger()

// TODO: Extend from tiptap extension
export const HTMLMark = Mark.create<any, { markdown: MarkdownMarkSpec }>({
  name: 'markdownHTMLMark',
  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize: {
          open(state, mark) {
			logger.debug(`>>> Entering open(state=${state},mark=${mark})`);
            if (!this.editor.storage.markdown.options.html) {
              console.warn(`Tiptap Markdown: "${mark.type.name}" mark is only available in html mode`)
              return ''
            }
			logger.debug(`<<< Exiting open(state=${state},mark=${mark})`);
            return getMarkTags(mark)?.[0] ?? ''
          },
          close(state, mark) {
			logger.debug(`>>> Entering close(state=${state},mark=${mark})`);
            if (!this.editor.storage.markdown.options.html) {
              return ''
            }
			logger.debug(`<<< Exiting close(state=${state},mark=${mark})`);
            return getMarkTags(mark)?.[1] ?? ''
          },
        },
        parse: {
          // handled by markdown-it
        },
      },
    }
  },
})

function getMarkTags(mark) {
logger.debug(`>>> Entering getMarkTags(mark=${mark})`);
  const schema = mark.type.schema
  const node = schema.text(' ', [mark])
  const html = getHTMLFromFragment(Fragment.from(node), schema)
  const match = html.match(/^(<.*?>) (<\/.*?>)$/)
logger.debug(`getMarkTags(mark=${mark}): node → ${node}`);
logger.debug(`getMarkTags(mark=${mark}): html → ${html}`);
  return match ? [match[1], match[2]] : null
}
