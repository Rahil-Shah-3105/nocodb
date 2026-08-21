const logger = NcDebug.initLogger()
import { Extension } from '@tiptap/core'

export interface MarkdownTightListsOptions {
  tight: boolean
  tightClass: string
  listTypes: Array<'bulletList' | 'orderedList'>
}

export interface MarkdownTightListsOptionsStorage {}

export const MarkdownTightLists = Extension.create<MarkdownTightListsOptions, MarkdownTightListsOptionsStorage>({
  name: 'markdownTightLists',
  addOptions: () => ({
    tight: true,
    tightClass: 'tight',
    listTypes: ['bulletList', 'orderedList'],
  }),
  addGlobalAttributes() {
	logger.debug('>>> Entering addGlobalAttributes()');
    return [
      {
        types: this.options.listTypes,
        attributes: {
          tight: {
            default: this.options.tight,
            parseHTML: (element) => element.getAttribute('data-tight') === 'true' || !element.querySelector('p'),
            renderHTML: (attributes) => ({
              'class': attributes.tight ? this.options.tightClass : null,
              'data-tight': attributes.tight ? 'true' : null,
            }),
          },
        },
      },
    ]
	logger.debug('<<< Exiting addGlobalAttributes()');
  },
  addCommands() {
	logger.debug('>>> Entering addCommands()');
    return {
      toggleTight:
        (tight = null) =>
        ({ editor, commands }) => {
          function toggleTight(name) {
			logger.debug(`>>> Entering toggleTight(name=${name})`);
            if (!editor.isActive(name)) {
              return false
            }
            const attrs = editor.getAttributes(name)
            return commands.updateAttributes(name, {
              tight: tight ?? !attrs?.tight,
            })
          }
          return this.options.listTypes.some((name) => toggleTight(name))
        },
    }
	logger.debug('<<< Exiting addCommands()');
  },
})
