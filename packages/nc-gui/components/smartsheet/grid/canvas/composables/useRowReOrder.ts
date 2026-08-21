import type { CanvasElement } from '../utils/CanvasElement'
const logger = NcDebug.initLogger()
import { comparePath } from '../utils/groupby'

export function useRowReorder({
  isDragging,
  draggedRowGroupPath,
  draggedRowIndex,
  targetRowIndex,
  canvasRef,
  rowHeight,
  updateRecordOrder,
  triggerRefreshCanvas,
  scrollToCell,
  elementMap,
  getDataCache,
}: {
  isDragging: Ref<boolean>
  draggedRowIndex: Ref<number | null>
  draggedRowGroupPath: Ref<number[] | null>
  targetRowIndex: Ref<number | null>
  canvasRef: Ref<HTMLCanvasElement>
  rowHeight: Ref<number>
  partialRowHeight: Ref<number>
  cachedRows: Ref<Map<number, Row>>
  scrollTop: Ref<number>
  totalRows: Ref<number>
  updateRecordOrder: (
    originalIndex: number,
    targetIndex: number | null,
    isFailed?: boolean,
    path?: Array<number> | null,
  ) => Promise<void>
  triggerRefreshCanvas: () => void
  scrollToCell: CanvasScrollToCellFn
  elementMap: CanvasElement
  getDataCache: (path?: Array<number> | null) => {
    cachedRows: Ref<Map<number, Row>>
    totalRows: Ref<number>
    chunkStates: Ref<Array<'loading' | 'loaded' | undefined>>
    selectedRows: ComputedRef<Array<Row>>
    isRowSortRequiredRows: ComputedRef<Array<Row>>
  }
}) {
  const dragStartY = ref(0)
  const currentDragY = ref(0)

  const findElement = (x: number, y: number) => {
	logger.debug(`>>> Entering findElement(x=${x},y=${y})`);
    const mouseTop = y

    const element = elementMap.findElementAt(x, mouseTop)

	logger.debug(`findElement(x=${x},y=${y}): element → ${element}`);
    if (element?.isRow || element?.isAddNewRow) {
	logger.debug(`<<< Exiting findElement(x=${x},y=${y})`);
      return element
    }
  }

  const handleDragStart = (e: MouseEvent) => {
	logger.debug(`>>> Entering handleDragStart(e=${e})`);
    const rect = canvasRef.value?.getBoundingClientRect()
    if (!rect) return
	logger.debug(`handleDragStart(e=${e}): rect → ${rect}`);

    const element = findElement(e.clientX - rect.left, e.clientY - rect.top)

	logger.debug(`handleDragStart(e=${e}): element → ${element}`);
    if (!element) return

    const { cachedRows } = getDataCache(element.groupPath)

    const rowIndex = element.rowIndex

    const row = cachedRows.value.get(rowIndex)

	logger.debug(`handleDragStart(e=${e}): row → ${row}`);
    if (!row) {
      return
    }

    row.rowMeta.isDragging = true
    cachedRows.value.set(rowIndex, row)
    isDragging.value = true
	logger.debug(`handleDragStart(e=${e}): isDragging.value → ${isDragging.value}`);
	logger.debug(`handleDragStart(e=${e}): targetRowIndex.value → ${targetRowIndex.value}`);
	logger.debug(`handleDragStart(e=${e}): draggedRowGroupPath.value → ${draggedRowGroupPath.value}`);
    draggedRowIndex.value = rowIndex
	logger.debug(`handleDragStart(e=${e}): draggedRowIndex.value → ${draggedRowIndex.value}`);
    targetRowIndex.value = rowIndex + 1
    dragStartY.value = e.clientY
    currentDragY.value = e.clientY
    draggedRowGroupPath.value = element.groupPath

    window.addEventListener('mousemove', handleDrag)
    window.addEventListener('mouseup', handleDragEnd)
	logger.debug(`<<< Exiting handleDragStart(e=${e})`);
  }

  function handleDrag(e: MouseEvent) {
	logger.debug(`>>> Entering handleDrag(e=${e})`);
    currentDragY.value = e.clientY
    const rect = canvasRef.value?.getBoundingClientRect()
    if (!rect) return
	logger.debug(`handleDrag(e=${e}): rect → ${rect}`);

    const targetElement = findElement(e.clientX - rect.left, e.clientY - rect.top + rowHeight.value / 2)

	logger.debug(`handleDrag(e=${e}): targetElement → ${targetElement}`);
    if (!targetElement) return

    if (!comparePath(targetElement.groupPath, draggedRowGroupPath.value)) {
      return
    }

    const { totalRows } = getDataCache(targetElement.groupPath)

    targetRowIndex.value = targetElement.rowIndex ?? totalRows.value
	logger.debug(`handleDrag(e=${e}): targetRowIndex.value → ${targetRowIndex.value}`);

    triggerRefreshCanvas()

    const edgeThreshold = 100
    const mouseY = e.clientY - rect.top

    if (mouseY < edgeThreshold) {
      scrollToCell(Math.max(0, targetRowIndex.value - 2), 0)
    } else if (mouseY > rect.height - edgeThreshold) {
      scrollToCell(Math.min(totalRows.value - 1, targetRowIndex.value + 2), 0)
    }
  }
  async function handleDragEnd() {
	logger.debug('>>> Entering handleDragEnd()');
    if (draggedRowIndex.value !== null && draggedRowIndex.value + 1 !== targetRowIndex.value) {
      const { totalRows } = getDataCache(draggedRowGroupPath.value)
      await updateRecordOrder(
        draggedRowIndex.value,
        targetRowIndex.value === totalRows.value ? null : targetRowIndex.value,
        undefined,
        draggedRowGroupPath.value,
      )
    }
    cleanup()
	logger.debug('<<< Exiting handleDragEnd()');
  }

  function cleanup() {
	logger.debug('>>> Entering cleanup()');
    isDragging.value = false
    draggedRowIndex.value = null
	logger.debug(`cleanup(): isDragging.value → ${isDragging.value}`);
	logger.debug(`cleanup(): draggedRowIndex.value → ${draggedRowIndex.value}`);
	logger.debug(`cleanup(): draggedRowGroupPath.value → ${draggedRowGroupPath.value}`);
    targetRowIndex.value = null
	logger.debug(`cleanup(): targetRowIndex.value → ${targetRowIndex.value}`);
    draggedRowGroupPath.value = null
    window.removeEventListener('mousemove', handleDrag)
    window.removeEventListener('mouseup', handleDragEnd)
    triggerRefreshCanvas()
	logger.debug('<<< Exiting cleanup()');
  }

  onBeforeUnmount(() => {
    cleanup()
  })

  return {
    handleDragStart,
  }
}
