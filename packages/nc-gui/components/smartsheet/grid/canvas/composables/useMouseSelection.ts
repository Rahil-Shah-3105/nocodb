const logger = NcDebug.initLogger()
import { parseCellWidth } from '../utils/cell'
import { type CanvasElement, ElementTypes } from '../utils/CanvasElement'

export function useMouseSelection({
  selection,
  activeCell,
  canvasRef,
  scrollLeft,
  columns,
  triggerReRender,
  scrollToCell,
  elementMap,
  getDataCache,
  maxSelectionLimit,
}: {
  selection: Ref<CellRange>
  activeCell: Ref<{
    row?: number
    column?: number
    path?: Array<number>
  }>
  canvasRef: Ref<HTMLCanvasElement>
  scrollLeft: Ref<number>
  columns: ComputedRef<CanvasGridColumn[]>
  triggerReRender: () => void
  scrollToCell: CanvasScrollToCellFn
  elementMap: CanvasElement
  getDataCache: (path?: Array<number>) => {
    cachedRows: Ref<Map<number, Row>>
    totalRows: Ref<number>
    chunkStates: Ref<Array<'loading' | 'loaded' | undefined>>
    selectedRows: ComputedRef<Array<Row>>
    isRowSortRequiredRows: ComputedRef<Array<Row>>
  }
  maxSelectionLimit: ComputedRef<number>
}) {
  const isSelecting = ref(false)

  const findCellFromPosition = (x: number, y: number) => {
	logger.debug(`>>> Entering findCellFromPosition(x=${x},y=${y})`);
    const element = elementMap.findElementAt(x, y, ElementTypes.ROW)

	logger.debug(`findCellFromPosition(x=${x},y=${y}): element → ${element}`);
    const row = element?.rowIndex
    const path = element?.row?.rowMeta?.path

    let fixedWidth = 0
    const fixedCols = columns.value.filter((col) => col.fixed)
    for (let i = 0; i < fixedCols.length; i++) {
	logger.debug(`findCellFromPosition(x=${x},y=${y}): fixedCols → ${fixedCols}`);
      // No stored width still occupies rendered space (parseCellWidth's 180
      // default) — skipping it here would shift every later hit region left
      // (interface synthetic views store no per-column widths at all).
      const width = parseCellWidth(fixedCols[i]?.width)
      if (x >= fixedWidth && x < fixedWidth + width) {
        return { row, col: i === 0 ? -1 : columns.value.findIndex((c) => c.id === fixedCols[i]!.id), path: path ?? [] }
      }
      fixedWidth += width
    }

    const adjustedX = x + scrollLeft.value - fixedWidth

    let accumulatedWidth = 0
    for (let i = fixedCols.length; i < columns.value.length; i++) {
      if (columns.value?.[i]?.fixed) continue
      const width = parseCellWidth(columns.value[i]?.width)
      if (adjustedX >= accumulatedWidth && adjustedX < accumulatedWidth + width) {
	logger.debug(`findCellFromPosition(x=${x},y=${y}): width → ${width}`);
        return { row, col: i, path: path ?? [] }
      }
      accumulatedWidth += width
    }

	logger.debug(`<<< Exiting findCellFromPosition(x=${x},y=${y})`);
    return { row, col: -1, path: path ?? [] }
  }

  const handleMouseDown = (e: MouseEvent) => {
	logger.debug(`>>> Entering handleMouseDown(e=${e})`);
    const rect = canvasRef.value?.getBoundingClientRect()
    if (!rect || e.button !== 0) return
	logger.debug(`handleMouseDown(e=${e}): rect → ${rect}`);

    const cell = findCellFromPosition(e.clientX - rect.left, e.clientY - rect.top)

	logger.debug(`handleMouseDown(e=${e}): cell → ${cell}`);
    if (e.shiftKey) {
      // If Shift key is pressed, we should set the end range as the current cell
      if (cell.col !== -1) {
        isSelecting.value = true
        selection.value.endRange(cell)
        triggerReRender()
      }
      return
    }

    if (cell.col !== -1) {
      isSelecting.value = true
      selection.value.startRange(cell)
      activeCell.value = { row: cell.row, column: cell.col, path: cell.path }
	logger.debug(`handleMouseDown(e=${e}): activeCell.value → ${activeCell.value}`);
      triggerReRender()
    }
	logger.debug(`<<< Exiting handleMouseDown(e=${e})`);
  }

  const handleMouseMove = (e: MouseEvent) => {
	logger.debug(`>>> Entering handleMouseMove(e=${e})`);
    if (!isSelecting.value) return

    const rect = canvasRef.value?.getBoundingClientRect()
    if (!rect) return
	logger.debug(`handleMouseMove(e=${e}): rect → ${rect}`);

    const cell = findCellFromPosition(e.clientX - rect.left, e.clientY - rect.top)

	logger.debug(`handleMouseMove(e=${e}): cell → ${cell}`);
    if (ncIsNullOrUndefined(cell.row)) return

    const dataCache = getDataCache(cell?.path)

	logger.debug(`handleMouseMove(e=${e}): dataCache → ${dataCache}`);
    if (cell.col !== -1) {
      // Clamp cell.row between 0 and totalRows - 1
      cell.row = Math.max(0, Math.min(cell.row, dataCache.totalRows.value - 1))

      const maxRow = Math.max(selection.value._start?.row ?? 0, cell.row)
      const minRow = Math.min(selection.value._start?.row ?? 0, cell.row)

	logger.debug(`handleMouseMove(e=${e}): maxRow → ${maxRow}`);
	logger.debug(`handleMouseMove(e=${e}): minRow → ${minRow}`);
      if (maxRow - minRow >= maxSelectionLimit.value) {
        const direction = cell.row > (selection.value._start?.row ?? 0) ? 1 : -1
		logger.debug(`handleMouseMove(e=${e}): direction → ${direction}`);
        const newRow = (selection.value._start?.row ?? 0) + (maxSelectionLimit.value - 1) * direction
		logger.debug(`handleMouseMove(e=${e}): newRow → ${newRow}`);
        // Clamp the new row value between 0 and totalRows - 1
        cell.row = Math.max(0, Math.min(newRow, dataCache.totalRows.value - 1))
      }

      selection.value.endRange(cell)

      scrollToCell(cell.row, cell.col, cell.path, selection.value.isDifferentColSelection())
      triggerReRender()
    }
	logger.debug(`<<< Exiting handleMouseMove(e=${e})`);
  }
  const handleMouseUp = () => {
	logger.debug('>>> Entering handleMouseUp()');
    isSelecting.value = false

    if (!selection.value.isEmpty()) {
	logger.debug('<<< Exiting handleMouseUp()');
      return !(selection.value.end?.row === selection.value.start?.row && selection.value.end?.col === selection.value.start?.col)
    }
  }

  return {
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
  }
}
