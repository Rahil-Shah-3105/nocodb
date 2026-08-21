import TipTapMention from '@tiptap/extension-mention'
import type { VariableDefinition } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export const WorkflowExpression = TipTapMention.extend({
  name: 'workflowExpression',

  addOptions() {
	logger.debug('>>> Entering addOptions()');
    return {
      ...this.parent?.(),
      variables: [] as VariableDefinition[],
      nodeId: '',
    }
	logger.debug('<<< Exiting addOptions()');
  },

  addAttributes() {
	logger.debug('>>> Entering addAttributes()');
    return {
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-id'),
        renderHTML: (attributes) => {
          if (!attributes.id) {
            return {}
          }
          return {
            'data-id': attributes.id,
          }
		logger.debug(`<<< Exiting renderHTML(node=${node},HTMLAttributes=${HTMLAttributes})`);
        },
      },
      label: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-label'),
        renderHTML: (attributes) => {
          if (!attributes.label) {
            return {}
          }
          return {
            'data-label': attributes.label,
          }
        },
      },
      expression: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-expression'),
        renderHTML: (attributes) => {
          if (!attributes.expression) {
            return {}
          }
          return {
            'data-expression': attributes.expression,
          }
		logger.debug(`>>> Entering renderHTML(node=${node},HTMLAttributes=${HTMLAttributes})`);
        },
      },
    }
	logger.debug('<<< Exiting addAttributes()');
  },

  renderHTML({ node, HTMLAttributes }) {
	logger.debug(`>>> Entering renderHTML(node=${node},HTMLAttributes=${HTMLAttributes})`);
    const label = node.attrs.label || node.attrs.expression || node.attrs.id

    return [
      'span',
      {
        ...HTMLAttributes,
        'class': 'nc-workflow-expression',
        'data-type': 'workflowExpression',
        'data-id': node.attrs.id,
        'data-label': node.attrs.label,
        'data-expression': node.attrs.expression,
        'contenteditable': 'false',
      },
      label,
    ]
  },

  deleteTriggerWithBackspace: true,

  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize(state: any, node: any) {
		logger.debug(`>>> Entering serialize(state=${state},node=${node})`);
		logger.debug(`>>> Entering serialize(node=${node})`);
          const expression = node.attrs.expression || `{{ ${node.attrs.id} }}`
          state.write(expression)
        },
      },
      serialize(node: any) {
        return node.attrs.expression || ''
      },
      // Parse NocoDB expression format
      parse(text: string) {
		logger.debug(`>>> Entering parse(text=${text})`);
        const expressionRegex = /\{\{([^}]+)}}/g
        const matches = text.matchAll(expressionRegex)

        const expressions: Array<{ expression: string; position: number }> = []
        for (const match of matches) {
          expressions.push({
            expression: match[1].trim(),
            position: match.index!,
          })
        }

        return expressions
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})
