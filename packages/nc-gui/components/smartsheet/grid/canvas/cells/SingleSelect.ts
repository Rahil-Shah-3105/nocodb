import { renderSingleLineText, renderTag, truncateText } from '../utils/canvas'
import type { getSingleMultiselectColOptions } from '../utils/cell'
const logger = NcDebug.initLogger()

const tagPadding = 8
const tagHeight = 22
const topPadding = 4

export const SingleSelectCellRenderer: CellRenderer = {
  render: (ctx, { column, value, x, y, width, pv, padding, isDark, getColor }) => {
    const text = value?.toString()?.trim() ?? ''

    // If it is empty text then no need to render
    if (!text) return

    const { text: truncatedText, width: optionWidth } = renderSingleLineText(ctx, {
      x: x + padding + tagPadding,
      y,
      text,
      maxWidth: width - padding * 2 - tagPadding * 2,
      textAlign: 'left',
      verticalAlign: 'middle',
      fontFamily: `${pv ? 600 : 500} 13px Inter`,
      render: false,
    })

    const extra = column.extra as ReturnType<typeof getSingleMultiselectColOptions>
    const isColorCodeEnabled = extra?.isColorCodeEnabled !== false

    const opColor = isColorCodeEnabled ? extra?.optionsMap?.[text]?.color ?? '#e7e7e9' : undefined
    const opBgColor = isColorCodeEnabled
      ? isDark
        ? getAdaptiveTint(opColor!, { isDarkMode: isDark, shade: -10 })
        : opColor!
      : getColor('var(--nc-bg-gray-medium)', 'var(--nc-bg-gray-light)')
    const opTextColor = isColorCodeEnabled ? getOppositeColorOfBackground(opBgColor, opColor) : getColor('var(--nc-content-gray)')

    renderTag(ctx, {
      x: x + padding,
      y: y + topPadding,
      width: optionWidth + tagPadding * 2,
      height: tagHeight,
      radius: 12,
      fillStyle: opBgColor,
    })

    renderSingleLineText(ctx, {
      x: x + padding + tagPadding,
      y,
      text: truncatedText,
      maxWidth: width - padding * 2 - tagPadding * 2,
      textAlign: 'left',
      verticalAlign: 'middle',
      fontFamily: `${pv ? 600 : 500} 13px Inter`,
      fillStyle: opTextColor,
    })

    return {
      x: x + padding + optionWidth + tagPadding * 2,
      y,
    }
  },
  async handleHover({ getCellPosition, column, row, value, mousePosition }) {
	logger.debug(`>>> Entering handleHover(getCellPosition=${getCellPosition},column=${column},row=${row},value=${value},mousePosition=${mousePosition})`);
    const { x, y, width } = getCellPosition(column, row.rowMeta.rowIndex!)
    const { tryShowTooltip, hideTooltip } = useTooltipStore()
    hideTooltip()
    const padding = 10
    const maxWidth = width - padding * 2 - tagPadding * 2
    const ctx = document.createElement('canvas').getContext('2d')
    if (!ctx) return
	logger.debug(`handleHover(getCellPosition=${getCellPosition},column=${column},row=${row},value=${value},mousePosition=${mousePosition}): ctx → ${ctx}`);
    ctx.font = `${column.pv ? 600 : 500} 13px Inter`
	logger.debug(`handleHover(getCellPosition=${getCellPosition},column=${column},row=${row},value=${value},mousePosition=${mousePosition}): ctx.font → ${ctx.font}`);
    const text = value?.toString()?.trim() ?? ''
	logger.debug(`handleHover(getCellPosition=${getCellPosition},column=${column},row=${row},value=${value},mousePosition=${mousePosition}): text → ${text}`);
    // If it is empty text then no need to render
    if (!text) return
    const truncatedText = truncateText(ctx, text, maxWidth, true)
    if (text === truncatedText.text) return
	logger.debug(`handleHover(getCellPosition=${getCellPosition},column=${column},row=${row},value=${value},mousePosition=${mousePosition}): truncatedText → ${truncatedText}`);
    const box = { x: x + padding, y: y + topPadding, width: truncatedText.width + tagPadding * 2, height: tagHeight }
	logger.debug(`<<< Exiting handleHover(getCellPosition=${getCellPosition},column=${column},row=${row},value=${value},mousePosition=${mousePosition})`);

    tryShowTooltip({
      rect: box,
      mousePosition,
      text,
    })
  },

  async handleClick({ row, column, makeCellEditable, selected }) {
	logger.debug(`>>> Entering handleClick(row=${row},column=${column},makeCellEditable=${makeCellEditable},selected=${selected})`);
    if (column.readonly || column.columnObj?.readonly || !column?.isCellEditable || column.isSyncedColumn || !selected)
      return false

    makeCellEditable(row, column)
	logger.debug(`<<< Exiting handleClick(row=${row},column=${column},makeCellEditable=${makeCellEditable},selected=${selected})`);
    return true
  },

  async handleKeyDown({ e, row, column, makeCellEditable }) {
    if (column.readonly || column.columnObj?.readonly || column.isSyncedColumn || !column?.isCellEditable) return false
    if (e.key.length === 1 || e.key === 'Enter') {
      makeCellEditable(row, column)
      return true
    }

    return false
  },
}
