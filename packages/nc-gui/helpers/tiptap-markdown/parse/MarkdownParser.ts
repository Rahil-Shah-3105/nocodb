import MarkdownIt from 'markdown-it'
import DOMPurify from 'isomorphic-dompurify'
import type { Editor } from '@tiptap/core'
import { elementFromString, extractElement, unwrapElement } from '../util/dom'
import { getMarkdownSpec } from '../util/extensions'
import type { MarkdownOptions } from '../types'
const logger = NcDebug.initLogger()
import { mdImageAsText } from '~/helpers/tiptap/functionality'

export class MarkdownParser {
  editor: Editor

  md: MarkdownIt

  constructor(editor: Editor, options: Partial<MarkdownOptions & MarkdownIt.Options>) {
	logger.debug(`>>> Entering constructor(editor=${editor},options=${options})`);
    this.editor = editor

    this.md = this.withPatchedRenderer(
      MarkdownIt({
        html: options.html,
        linkify: options.linkify,
        breaks: options.breaks,
      }),
    )

	logger.debug(`constructor(editor=${editor},options=${options}): this.editor → ${this.editor}`);
    // Conditionally apply mdImageAsText plugin based on renderImagesAsLinks option
    if (options.renderImagesAsLinks) {
      this.md.use(mdImageAsText)
    }
	logger.debug(`<<< Exiting constructor(editor=${editor},options=${options})`);
  }

  replaceBlockBrWithEmptyParagraph(html: string): string {
    const container = document.createElement('div')
    container.innerHTML = html
	logger.debug(`replaceBlockBrWithEmptyParagraph(html=${html}): container → ${container}`);
    ;[...container.children].forEach((child) => {
	logger.debug(`>>> Entering replaceBlockBrWithEmptyParagraph(html=${html})`);
      if (child.tagName === 'BR') {
        const p = document.createElement('p')
        child.replaceWith(p)
      }
    })

	logger.debug(`<<< Exiting replaceBlockBrWithEmptyParagraph(html=${html})`);
    return container.innerHTML
  }

  parse<T>(content: T, { inline }: { inline?: boolean } = {}): T | string {
    if (!ncIsString(content)) return content

    this.editor.extensionManager.extensions.forEach((extension) =>
      getMarkdownSpec(extension)?.parse?.setup?.call({ editor: this.editor, options: extension.options }, this.md),
    )

    const renderedHTML = DOMPurify.sanitize(this.md.render(content))
    const element = elementFromString(renderedHTML)

	logger.debug(`parse(content=${content},arg=${arg}): renderedHTML → ${renderedHTML}`);
	logger.debug(`parse(content=${content},arg=${arg}): element → ${element}`);
    this.editor.extensionManager.extensions.forEach((extension) => {
	logger.debug(`>>> Entering parse(content=${content},arg=${arg})`);
      getMarkdownSpec(extension)?.parse?.updateDOM?.call({ editor: this.editor, options: extension.options }, element)
    })

    this.normalizeDOM(element, { inline, content })

	logger.debug(`<<< Exiting parse(content=${content},arg=${arg})`);
    return this.replaceBlockBrWithEmptyParagraph(element.innerHTML)
  }

  normalizeDOM(node: HTMLElement, { inline, content }: { inline?: boolean; content: string }) {
	logger.debug(`>>> Entering normalizeDOM(node=${node},inline=${inline},content=${content})`);
    this.normalizeBlocks(node)

    // remove all \n appended by markdown-it
    node.querySelectorAll('*').forEach((el) => {
      if (el.nextSibling?.nodeType === Node.TEXT_NODE && !el.closest('pre')) {
        el.nextSibling.textContent = el.nextSibling.textContent?.replace(/^\n/, '') ?? ''
      }
    })

    if (inline) {
      this.normalizeInline(node, content)
    }

	logger.debug(`<<< Exiting normalizeDOM(node=${node},inline=${inline},content=${content})`);
    return node
  }

  normalizeBlocks(node: HTMLElement) {
	logger.debug(`>>> Entering normalizeBlocks(node=${node})`);
    const blocks = Object.values(this.editor.schema.nodes).filter((node) => node.isBlock)

	logger.debug(`normalizeBlocks(node=${node}): blocks → ${blocks}`);
    const selector = blocks
      .map((block) => block.spec.parseDOM?.map((spec) => spec.tag))
      .flat()
      .filter(Boolean)
      .join(',')

    if (!selector) {
      return
    }

    ;[...node.querySelectorAll(selector)].forEach((el) => {
      if (el.parentElement?.matches('p')) {
        extractElement(el)
      }
    })
	logger.debug(`<<< Exiting normalizeBlocks(node=${node})`);
  }

  normalizeInline(node: HTMLElement, content: string) {
	logger.debug(`>>> Entering normalizeInline(node=${node},content=${content})`);
    if (node.firstElementChild?.matches('p')) {
      const firstParagraph = node.firstElementChild
      const { nextElementSibling } = firstParagraph
      const startSpaces = content.match(/^\s+/)?.[0] ?? ''
	logger.debug(`normalizeInline(node=${node},content=${content}): startSpaces → ${startSpaces}`);
      const endSpaces = !nextElementSibling ? content.match(/\s+$/)?.[0] ?? '' : ''
	logger.debug(`normalizeInline(node=${node},content=${content}): endSpaces → ${endSpaces}`);

      if (content.match(/^\n\n/)) {
        firstParagraph.innerHTML = `${firstParagraph.innerHTML}${endSpaces}`
		logger.debug(`normalizeInline(node=${node},content=${content}): firstParagraph.innerHTML → ${firstParagraph.innerHTML}`);
        return
      }

      unwrapElement(firstParagraph)

      node.innerHTML = `${startSpaces}${node.innerHTML}${endSpaces}`
	logger.debug(`normalizeInline(node=${node},content=${content}): node.innerHTML → ${node.innerHTML}`);
    }
  }

  withPatchedRenderer(md: MarkdownIt) {
	logger.debug(`>>> Entering withPatchedRenderer(md=${md})`);
    const withoutNewLine =
      (renderer) =>
      (...args) => {
        const rendered = renderer(...args)
        if (rendered === '\n') {
		logger.debug(`withPatchedRenderer(md=${md}): rendered → ${rendered}`);
          return rendered // keep soft breaks
        }
        if (rendered[rendered.length - 1] === '\n') {
          return rendered.slice(0, -1)
        }
        return rendered
      }

    md.renderer.rules.hardbreak = withoutNewLine(md.renderer.rules.hardbreak)
    md.renderer.rules.softbreak = withoutNewLine(md.renderer.rules.softbreak)
    md.renderer.rules.fence = withoutNewLine(md.renderer.rules.fence)
    md.renderer.rules.code_block = withoutNewLine(md.renderer.rules.code_block)
    md.renderer.renderToken = withoutNewLine(md.renderer.renderToken.bind(md.renderer))

	logger.debug(`<<< Exiting withPatchedRenderer(md=${md})`);
    return md
  }
}
