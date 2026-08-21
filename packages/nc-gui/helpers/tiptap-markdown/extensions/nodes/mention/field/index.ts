import TipTapMention from '@tiptap/extension-mention'
import type MarkdownIt from 'markdown-it'
import regexp from 'markdown-it-regexp'
import type { UserType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

// Todo: Update user mention to field mention

const USER_ID_REGEXP = /@\(([^)]+)\)/

export const parseFieldMention = (
  users: (Partial<UserType> | Partial<User>)[] = [],
  currentUser?: Partial<UserType> | Partial<User> | null,
  isReadonly = false,
) => {
logger.debug(`>>> Entering parseFieldMention(users=${users},currentUser=${currentUser},isReadonly=${isReadonly})`);
  return regexp(USER_ID_REGEXP, (match) => {
    const id = match[1]?.split('|')?.[0]
    const bUser =
      users.find((user) => user?.id && user.id === id) ||
      ({
        id,
        email: match[1]?.split('|')?.[1],
        display_name: match[1]?.split('|')?.[2],
      } as User)

	logger.debug(`<<< Exiting parseFieldMention(users=${users},currentUser=${currentUser},isReadonly=${isReadonly})`);
    const processedContent = bUser?.display_name && bUser.display_name.length > 0 ? bUser.display_name : bUser?.email

    let className = 'mention'
    if (bUser.id === currentUser?.id) {
      className += ' nc-current-user'
    }

    return `<span class="${className}" data-id='${JSON.stringify({
      id: bUser?.id,
      email: bUser?.email,
      name: bUser?.display_name ?? '',
      isSameUser: bUser?.id === currentUser?.id,
    })}'  data-type="mention">${isReadonly ? '<span>@</span>' : '@'}${processedContent}</span>`
  })
}

export const FieldMention = TipTapMention.extend({
  addOptions() {
	logger.debug('>>> Entering addOptions()');
    return {
      ...this.parent?.(),
      users: [],
      currentUser: {},
    }
	logger.debug('<<< Exiting addOptions()');
  },
  renderHTML({ HTMLAttributes }) {
	logger.debug(`>>> Entering renderHTML(HTMLAttributes=${HTMLAttributes})`);
    const attributes = parseProp(HTMLAttributes['data-id'])

    const innerText = attributes.name && attributes.name.length > 0 ? attributes.name : attributes.email
	logger.debug(`renderHTML(HTMLAttributes=${HTMLAttributes}): attributes → ${attributes}`);

    const styles = attributes.isSameUser === true || attributes.isSameUser === 'true' ? 'nc-current-user' : ''
	logger.debug(`renderHTML(HTMLAttributes=${HTMLAttributes}): styles → ${styles}`);

    return [
      'span',
      {
        'class': `mention ${styles}`,
        'data-type': 'mention',
        'data-id': HTMLAttributes['data-id'],
      },
      [
        'span',
        {
          style: 'font-weight: 800;',
        },
        '@',
      ],
      innerText,
    ]
	logger.debug(`<<< Exiting renderHTML(HTMLAttributes=${HTMLAttributes})`);
  },

  deleteTriggerWithBackspace: true,
  addStorage() {
	logger.debug('>>> Entering addStorage()');
    return {
      markdown: {
        serialize(state: any, node: any) {
		logger.debug(`>>> Entering serialize(state=${state},node=${node})`);
          const user = node.attrs.id
          if (user?.id) {
            state.write(`@(${user.id}|${user.email ?? ''}|${user.name ?? ''})`)
          }
			logger.debug(`<<< Exiting serialize(state=${state},node=${node})`);
        },
        parse: {
          setup(markdownit: MarkdownIt) {
			logger.debug(`>>> Entering setup(markdownit=${markdownit})`);
            markdownit.use(parseFieldMention(this.options.users, this.options.currentUser))
			logger.debug(`<<< Exiting setup(markdownit=${markdownit})`);
          },
        },
      },
    }
	logger.debug('<<< Exiting addStorage()');
  },
})
