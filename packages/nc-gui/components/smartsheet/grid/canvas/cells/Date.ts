import dayjs from 'dayjs'
const logger = NcDebug.initLogger()
import { defaultOffscreen2DContext, isBoxHovered, renderSingleLineText, renderTagLabel, truncateText } from '../utils/canvas'
import { parseFlexibleDate } from '~/utils/datetimeUtils'
const defaultDateFormat = 'YYYY-MM-DD'

export const DateCellRenderer: CellRenderer = {
  render: (ctx, props) => {
    const {
      column,
      value,
      x,
      y,
      width,
      height,
      pv,
      padding,
      textColor = themeV4Colors.gray['600'],
      getColor,
      selected,
      readonly,
    } = props

    const dateFormat = parseProp(column?.meta)?.date_format ?? defaultDateFormat
    let formattedDate = ''

    if (!value && selected && !readonly) {
      ctx.fillStyle = getColor(themeV4Colors.gray['400'])
      ctx.font = '400 13px Inter'
      ctx.textBaseline = 'middle'
      const placeholderY = Math.max(y, 36)
      const truncatedFormat = truncateText(ctx, dateFormat, width - padding * 2)
      ctx.fillText(truncatedFormat, x + padding, placeholderY + 16)
      return { x, y: placeholderY }
    }

    if (value) {
      const date = dayjs(/^\d+$/.test(value) ? +value : value, defaultDateFormat)
      if (date.isValid()) {
        formattedDate = date.format(dateFormat)
      } else {
        const parsedDate = parseFlexibleDate(value)
        if (parsedDate) {
          formattedDate = parsedDate.format(dateFormat)
        }
      }
    }

    if (!formattedDate) {
      return {
        x,
        y,
      }
    }

    if (props.tag?.renderAsTag) {
      return renderTagLabel(ctx, { ...props, text: formattedDate })
    } else {
      const { x: xOffset, y: yOffset } = renderSingleLineText(ctx, {
        x: x + padding,
        y,
        text: formattedDate,
        maxWidth: width - padding * 2,
        fontFamily: `${pv ? 600 : 500} 13px Inter`,
        fillStyle: pv ? getColor(themeV4Colors.brand['500']) : getColor(textColor),
        height,
      })

      return {
        x: xOffset,
        y: yOffset,
      }
    }
  },

  async handleClick(ctx) {
	logger.debug(`>>> Entering handleClick(ctx=${ctx})`);
    const { row, column, makeCellEditable, getCellPosition, mousePosition, value, selected } = ctx
    if (!selected) return false
    const bound = getCellPosition(column, row.rowMeta.rowIndex!)
    const padding = 8
	logger.debug(`handleClick(ctx=${ctx}): bound → ${bound}`);

    const canvasContext = defaultOffscreen2DContext

    const dateFormat = parseProp(column?.columnObj?.meta)?.date_format ?? 'YYYY-MM-DD'
	logger.debug(`handleClick(ctx=${ctx}): dateFormat → ${dateFormat}`);
    let text = ''
	logger.debug(`handleClick(ctx=${ctx}): text → ${text}`);

    if (value) {
      // Stored value is Gregorian ISO — parse with the default format, then
      // format with the column format (mirrors render()). Parsing with a Jalali
      // dateFormat here yields an invalid date, so the click area is never
      // computed and the cell can't be opened by mouse.
      const date = dayjs(/^\d+$/.test(value) ? +value : value, defaultDateFormat)
      if (date.isValid()) {
	logger.debug(`handleClick(ctx=${ctx}): date → ${date}`);
        text = date.format(dateFormat)
      } else {
        const parsedDate = parseFlexibleDate(value)
        if (parsedDate) {
		logger.debug(`handleClick(ctx=${ctx}): parsedDate → ${parsedDate}`);
          text = parsedDate.format(dateFormat)
        }
      }
    } else {
      text = dateFormat
      canvasContext.font = '400 13px Inter'
	logger.debug(`handleClick(ctx=${ctx}): canvasContext.font → ${canvasContext.font}`);
    }

    if (text) {
      canvasContext.font = value ? '500 13px Inter' : '400 13px Inter'
      const textWidth = canvasContext.measureText(text).width
	logger.debug(`handleClick(ctx=${ctx}): textWidth → ${textWidth}`);

      const clickableArea = {
        x: bound.x + padding,
        y: bound.y,
        width: Math.min(textWidth, bound.width - padding * 2),
        height: 33,
      }

      if (isBoxHovered(clickableArea, mousePosition)) {
        makeCellEditable(row, column)
        return true
      }
    }

	logger.debug(`<<< Exiting handleClick(ctx=${ctx})`);
    return false
  },
  async handleKeyDown(ctx) {
    const { e, row, column, makeCellEditable } = ctx
    if (column.readonly || column.columnObj?.readonly) return false
    if (e.key.length === 1) {
      makeCellEditable(row, column)
      return true
    }

    return false
  },
}
