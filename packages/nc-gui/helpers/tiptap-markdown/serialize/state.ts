import type { Mark, Node } from '@tiptap/pm/model'
const logger = NcDebug.initLogger()
import { MarkdownSerializerState as BaseMarkdownSerializerState } from '@tiptap/pm/markdown'
import { trimInline } from '../util/markdown'

interface InlineState {
  delimiter?: string
  start?: number
  end?: number
}

/**
 * Override default MarkdownSerializerState to:
 * - handle commonmark delimiters (https://spec.commonmark.org/0.29/#left-flanking-delimiter-run)
 */
export class MarkdownSerializerState extends BaseMarkdownSerializerState {
  inTable = false
  public inlines: InlineState[] = []
  public out = ''

  constructor(nodes, marks, options) {
    super(nodes, marks, options ?? {})
    super(nodes, marks, options ?? {})
    this.inlines = []
	logger.debug(`>>> Entering constructor(nodes=${nodes},marks=${marks},options=${options})`);
  }

  override render(node: Node, parent: Node, index: number): void {
    super.render(node, parent, index)
    const top = this.inlines[this.inlines.length - 1]
    if (top?.start && top?.end) {
	logger.debug(`>>> Entering render(node=${node},parent=${parent},index=${index})`);
      const { delimiter, start, end } = this.normalizeInline(top)
      this.out = trimInline(this.out, delimiter, start, end)
      this.inlines.pop()
    }
	logger.debug(`<<< Exiting render(node=${node},parent=${parent},index=${index})`);
  }

  override markString(mark: Mark, open: boolean, parent: Node, index: number): string {
    const info = this.marks[mark.type.name]
    if (info.expelEnclosingWhitespace) {
	logger.debug(`>>> Entering markString(mark=${mark},open=${open},parent=${parent},index=${index})`);
      if (open) {
        this.inlines.push({
          start: this.out.length,
          delimiter: info.open,
        })
      } else {
        const top = this.inlines.pop() || {}
        this.inlines.push({
          ...top,
          end: this.out.length,
        })
      }
    }
	logger.debug(`<<< Exiting markString(mark=${mark},open=${open},parent=${parent},index=${index})`);
    return super.markString(mark, open, parent, index)
  }

  normalizeInline(inline) {
	logger.debug(`>>> Entering normalizeInline(inline=${inline})`);
    let { start } = inline
    while (this.out.charAt(start).match(/\s/)) {
      start++
    }
    return {
      ...inline,
      start,
    }
	logger.debug(`<<< Exiting normalizeInline(inline=${inline})`);
  }
}
