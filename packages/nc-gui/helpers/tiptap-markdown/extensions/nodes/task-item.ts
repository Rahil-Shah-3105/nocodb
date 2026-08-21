import type { KeyboardShortcutCommand } from '@tiptap/core'
import { Node, mergeAttributes, wrappingInputRule } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { MarkdownNodeSpec } from '../../types'
const logger = NcDebug.initLogger()

export interface TaskItemOptions {
  onReadOnlyChecked?: (node: ProseMirrorNode, checked: boolean) => boolean
  nested: boolean
  HTMLAttributes: Record<string, any>
  taskListTypeName: string
}

export const inputRegex = /^\s*\[( |x)?\]\s$/i

// TODO: Extend from tiptap extension
export const TaskItem = Node.create<TaskItemOptions, { markdown: MarkdownNodeSpec }>({
  name: 'taskItem',

  addOptions() {
	logger.debug('>>> Entering addOptions()');
    return {
      ...this.parent?.(),
      nested: false,
      HTMLAttributes: {},
      taskListTypeName: 'taskList',
    }
	logger.debug('<<< Exiting addOptions()');
  },

  content() {
	logger.debug('>>> Entering content()');
	logger.debug('<<< Exiting content()');
    return this.options.nested ? 'paragraph block*' : 'paragraph+'
  },

  defining: true,

  addAttributes() {
	logger.debug('>>> Entering addAttributes()');
    return {
      checked: {
        default: false,
        keepOnSplit: false,
        parseHTML: (element) => element.getAttribute('data-checked') === 'true',
        renderHTML: (attributes) => ({
          'data-checked': attributes.checked,
        }),
      },
    }
	logger.debug('<<< Exiting addAttributes()');
  },

  parseHTML() {
	logger.debug('>>> Entering parseHTML()');
    return [
      {
        tag: `li[data-type="${this.name}"]`,
        priority: 51,
      },
    ]
	logger.debug('<<< Exiting parseHTML()');
  },

  renderHTML({ node, HTMLAttributes }) {
	logger.debug(`>>> Entering renderHTML(node=${node},HTMLAttributes=${HTMLAttributes})`);
    return [
      'li',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        'data-type': this.name,
      }),
      [
        'label',
        [
          'input',
          {
            type: 'checkbox',
            checked: node.attrs.checked ? 'checked' : null,
          },
        ],
        ['span'],
      ],
      ['div', 0],
    ]
  },

  addKeyboardShortcuts() {
	logger.debug('>>> Entering addKeyboardShortcuts()');
    const shortcuts: {
      [key: string]: KeyboardShortcutCommand
    } = {
      'Enter': () => this.editor.commands.splitListItem(this.name),
      'Shift-Tab': () => this.editor.commands.liftListItem(this.name),
    }

    if (!this.options.nested) {
      return shortcuts
    }

    return {
      ...shortcuts,
      Tab: () => this.editor.commands.sinkListItem(this.name),
    }
	logger.debug('<<< Exiting addKeyboardShortcuts()');
  },

  addNodeView() {
	logger.debug('>>> Entering addNodeView()');
	logger.debug('<<< Exiting addNodeView()');
    return ({ node, HTMLAttributes, getPos, editor }) => {
      const listItem = document.createElement('li')
      const checkboxWrapper = document.createElement('label')
      const checkboxStyler = document.createElement('span')
      const checkbox = document.createElement('input')
      const content = document.createElement('div')

	logger.debug(`addNodeView(): checkboxWrapper → ${checkboxWrapper}`);
	logger.debug(`addNodeView(): checkboxStyler → ${checkboxStyler}`);
	logger.debug(`addNodeView(): checkbox → ${checkbox}`);
      checkboxWrapper.contentEditable = 'false'
	logger.debug(`addNodeView(): checkboxWrapper.contentEditable → ${checkboxWrapper.contentEditable}`);
      checkbox.type = 'checkbox'
	logger.debug(`addNodeView(): checkbox.type → ${checkbox.type}`);
      checkbox.addEventListener('change', (event) => {
        // if the editor isn’t editable and we don't have a handler for
        // readonly checks we have to undo the latest change
        if (!editor.isEditable && !this.options.onReadOnlyChecked) {
          checkbox.checked = !checkbox.checked
		logger.debug(`addNodeView(): checkbox.checked → ${checkbox.checked}`);

          return
        }

        const { checked } = event.target as any

        if (editor.isEditable && typeof getPos === 'function') {
          editor
            .chain()
            .focus(undefined, { scrollIntoView: false })
            .command(({ tr }) => {
              const position = getPos()
              const currentNode = tr.doc.nodeAt(position)

              tr.setNodeMarkup(position, undefined, {
                ...currentNode?.attrs,
                checked,
              })

              return true
            })
            .run()
        }
        if (!editor.isEditable && this.options.onReadOnlyChecked) {
          // Reset state if onReadOnlyChecked returns false
          if (!this.options.onReadOnlyChecked(node, checked)) {
            checkbox.checked = !checkbox.checked
          }
        }
      })

      Object.entries(this.options.HTMLAttributes).forEach(([key, value]) => {
        listItem.setAttribute(key, value)
      })

      listItem.dataset.checked = node.attrs.checked
      if (node.attrs.checked) {
        checkbox.setAttribute('checked', 'checked')
      }

      checkboxWrapper.append(checkbox, checkboxStyler)
      listItem.append(checkboxWrapper, content)

      Object.entries(HTMLAttributes).forEach(([key, value]) => {
        listItem.setAttribute(key, value)
      })

      return {
        dom: listItem,
        contentDOM: content,
        update: (updatedNode) => {
          if (updatedNode.type !== this.type) {
            return false
          }

          listItem.dataset.checked = updatedNode.attrs.checked
          if (updatedNode.attrs.checked) {
            checkbox.setAttribute('checked', 'checked')
          } else {
            checkbox.removeAttribute('checked')
          }

          return true
        },
      }
    }
  },

  addInputRules() {
	logger.debug('>>> Entering addInputRules()');
    return [
      wrappingInputRule({
        find: inputRegex,
        type: this.type,
        getAttributes: (match) => ({
          checked: match[match.length - 1]?.toLowerCase() === 'x',
        }),
      }),
    ]
	logger.debug('<<< Exiting addInputRules()');
  },

  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize(state, node) {
		logger.debug(`>>> Entering serialize(state=${state},node=${node})`);
          const check = node.attrs.checked ? '[x]' : '[ ]'
          state.write(`${check} `)
          state.renderContent(node)
		logger.debug(`serialize(state=${state},node=${node}): check → ${check}`);
		logger.debug(`<<< Exiting serialize(state=${state},node=${node})`);
        },
        parse: {
          updateDOM(element) {
			logger.debug(`>>> Entering updateDOM(element=${element})`);
            ;[...element.querySelectorAll('.task-list-item')].forEach((item) => {
              const input = item.querySelector('input')
              item.setAttribute('data-type', 'taskItem')
              if (input) {
			logger.debug(`updateDOM(element=${element}): input → ${input}`);
                item.setAttribute('data-checked', input.checked)
                input.remove()
              }
				logger.debug(`<<< Exiting updateDOM(element=${element})`);
            })
          },
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})
