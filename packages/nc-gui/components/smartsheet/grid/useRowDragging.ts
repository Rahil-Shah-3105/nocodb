import type { ComputedRef, Ref } from 'vue'
import type { Row } from '~/lib/types'
const logger = NcDebug.initLogger()

export const useRowDragging = ({
  updateRecordOrder,
  gridWrapper,
  virtualMargin,
  rowSlice,
  rowHeight,
  totalRows,
  cachedRows,
}: {
  gridWrapper: Ref<HTMLElement | undefined>
  updateRecordOrder: (
    originalIndex: number,
    targetIndex: number | null,
    isFailed?: boolean,
    path?: Array<number>,
  ) => Promise<void>
  onDragStart?: (row: Row, e: MouseEvent) => void
  rowHeight: ComputedRef<number>
  rowSlice: { start: number; end: number }
  totalRows: Ref<number>
  cachedRows: Ref<Map<number, Row>>
  virtualMargin: number
}) => {
  const isDragging = ref(false)
  const row = ref<null | Row>(null)
  const startRowTop = ref(0)
  const targetRow = ref<null | Row>(null)
  const mouseStart = ref(0)
  const draggingTop = ref(0)
  const targetTop = ref(32)
  const lastMoveEvent = ref<null | MouseEvent>(null)
  const autoScrolling = ref(false)
  const animationFrameId = ref<number | null>(null)

logger.debug(`useRowDragging(): isDragging → ${isDragging}`);
logger.debug(`useRowDragging(): row → ${row}`);
logger.debug(`useRowDragging(): startRowTop → ${startRowTop}`);
logger.debug(`useRowDragging(): targetRow → ${targetRow}`);
logger.debug(`useRowDragging(): mouseStart → ${mouseStart}`);
logger.debug(`useRowDragging(): draggingTop → ${draggingTop}`);
logger.debug(`useRowDragging(): targetTop → ${targetTop}`);
logger.debug(`useRowDragging(): lastMoveEvent → ${lastMoveEvent}`);
logger.debug(`useRowDragging(): autoScrolling → ${autoScrolling}`);
logger.debug('>>> Entering useRowDragging()');
  const clonedElement = ref<HTMLElement | null>(null)

logger.debug(`useRowDragging(): clonedElement → ${clonedElement}`);
  const createClonedElement = (originalElement: HTMLElement, rowIndex: number) => {
	logger.debug(`>>> Entering createClonedElement(originalElement=${originalElement},rowIndex=${rowIndex})`);
    const clone = originalElement.cloneNode(true) as HTMLElement
    clone.style.position = 'absolute'
	logger.debug(`createClonedElement(originalElement=${originalElement},rowIndex=${rowIndex}): clone → ${clone}`);
    clone.style.background = 'white'
    clone.style.width = `${500}px`
    clone.style.overflowX = 'hidden'
    clone.style.height = `${originalElement.offsetHeight}px`
    clone.style.pointerEvents = 'none'
    clone.style.zIndex = '1000'
    clone.style.border = '1px solid #D5D5D9'
    clone.style.transition = 'transform'
    clone.style.borderRadius = '6px'
    clone.style.boxShadow = '0px 12px 16px -4px rgba(0, 0, 0, 0.10), 0px 4px 6px -2px rgba(0, 0, 0, 0.06)'
    clone.style.transformOrigin = 'center center'
    clone.style.animation = `dragStart 0.2s ease-out forwards`

    clone.setAttribute('data-testid', `grid-row-${rowIndex}`)
    document.body.appendChild(clone)
	logger.debug(`<<< Exiting createClonedElement(originalElement=${originalElement},rowIndex=${rowIndex})`);
    return clone
  }

  const updateClonePosition = (clientX: number) => {
	logger.debug(`>>> Entering updateClonePosition(clientX=${clientX})`);
    if (!clonedElement.value || !gridWrapper.value) return
    clonedElement.value.style.top = `${draggingTop.value + 48 + 44 + 32}px`
    clonedElement.value.style.left = `${clientX}px`
	logger.debug(`<<< Exiting updateClonePosition(clientX=${clientX})`);
  }

  const removeClonedElement = () => {
	logger.debug('>>> Entering removeClonedElement()');
    if (clonedElement.value) {
      clonedElement.value.remove()
      clonedElement.value = null
	logger.debug('<<< Exiting removeClonedElement()');
    }
  }

logger.debug(`useRowDragging(): clonedElement.value → ${clonedElement.value}`);
  const moveHandler = (event: MouseEvent | null, startAutoScroll = false) => {
	logger.debug(`>>> Entering moveHandler(event=${event},startAutoScroll=${startAutoScroll})`);
    try {
      if (event !== null) {
        event.preventDefault()
        lastMoveEvent.value = event
      } else {
        event = lastMoveEvent.value
      }

      if (!gridWrapper.value || !event) return

      const gridWrapperRect = gridWrapper.value.getBoundingClientRect()
      const gridWrapperHeight = gridWrapperRect.bottom - gridWrapperRect.top
	logger.debug(`moveHandler(event=${event},startAutoScroll=${startAutoScroll}): gridWrapperRect → ${gridWrapperRect}`);

      draggingTop.value = Math.max(
        0,
        Math.min(startRowTop.value + event.clientY - mouseStart.value, gridWrapperHeight - rowHeight.value),
      )
      updateClonePosition(event.clientX)

      const mouseTop = event.clientY - gridWrapperRect.top + gridWrapper.value.scrollTop
      const rowIndex = Math.max(0, Math.min(Math.round(mouseTop / rowHeight.value), totalRows.value + 1))

	logger.debug(`moveHandler(event=${event},startAutoScroll=${startAutoScroll}): rowIndex → ${rowIndex}`);
      const visibleStart = Math.max(0, rowSlice.start - virtualMargin)
      const adjustedRowIndex = Math.max(visibleStart, Math.min(rowIndex, rowSlice.end + virtualMargin))

	logger.debug(`moveHandler(event=${event},startAutoScroll=${startAutoScroll}): visibleStart → ${visibleStart}`);
	logger.debug(`moveHandler(event=${event},startAutoScroll=${startAutoScroll}): adjustedRowIndex → ${adjustedRowIndex}`);
      targetTop.value = Math.max(adjustedRowIndex * rowHeight.value, 32) + (rowHeight.value === 32 ? 0 : 32)

      if (targetTop.value === 0 && rowHeight.value !== 32) {
        targetTop.value = targetTop.value - 32
      }

      const beforeRowIndex = rowIndex - rowSlice.start - (rowHeight.value === 32 ? 1 : 0)

	logger.debug(`moveHandler(event=${event},startAutoScroll=${startAutoScroll}): beforeRowIndex → ${beforeRowIndex}`);
      if (!autoScrolling.value || !startAutoScroll) {
        const side = Math.ceil((gridWrapperHeight / 100) * 10)
        const autoScrollMouseTop = event.clientY - gridWrapperRect.top
		logger.debug(`moveHandler(event=${event},startAutoScroll=${startAutoScroll}): side → ${side}`);
        const autoScrollMouseBottom = gridWrapperHeight - autoScrollMouseTop

        let speed = 0

        const canScrollUp = gridWrapper.value.scrollTop > 0
        const canScrollDown = gridWrapper.value.scrollTop < gridWrapper.value.scrollHeight - gridWrapperHeight

        if (autoScrollMouseTop < side && canScrollUp) {
          speed = -(6 - Math.ceil((Math.max(0, autoScrollMouseTop) / side) * 6))
        } else if (autoScrollMouseBottom < side && canScrollDown) {
          speed = 6 - Math.ceil((Math.max(0, autoScrollMouseBottom) / side) * 6)
        }

        if (speed !== 0) {
          const newScrollTop = gridWrapper.value.scrollTop + speed

          if (newScrollTop >= 0 && newScrollTop <= gridWrapper.value.scrollHeight - gridWrapperHeight) {
            autoScrolling.value = true
            gridWrapper.value.scrollTop = newScrollTop

            if (animationFrameId.value !== null) {
              cancelAnimationFrame(animationFrameId.value)
            }
            animationFrameId.value = requestAnimationFrame(() => {
              moveHandler(null, false)
            })
          } else {
            autoScrolling.value = false
          }
        } else {
          autoScrolling.value = false
          if (animationFrameId.value !== null) {
            cancelAnimationFrame(animationFrameId.value)
            animationFrameId.value = null
          }
        }
      }
      const newTargetRow = cachedRows.value.get(Math.max(rowSlice.start + beforeRowIndex, 0))
      targetRow.value = newTargetRow
	logger.debug(`moveHandler(event=${event},startAutoScroll=${startAutoScroll}): newTargetRow → ${newTargetRow}`);

      if (
        newTargetRow?.rowMeta.rowIndex !== row.value.rowMeta.rowIndex &&
        newTargetRow?.rowMeta.rowIndex !== row.value.rowMeta.rowIndex + 1
      ) {
        targetTop.value = Math.max(adjustedRowIndex * rowHeight.value, 32) + (rowHeight.value === 32 ? 0 : 32)
      } else {
        targetTop.value = -9999
      }
    } catch (error) {
      console.error('Error in moveHandler:', error)
      cancel()
    }
	logger.debug(`<<< Exiting moveHandler(event=${event},startAutoScroll=${startAutoScroll})`);
  }

  const mouseUp = async (event: MouseEvent) => {
	logger.debug(`>>> Entering mouseUp(event=${event})`);
    try {
      event.preventDefault()
      cancel()

      const isSamePosition =
        row.value?.rowMeta?.rowIndex === targetRow.value?.rowMeta?.rowIndex ||
        targetRow.value?.rowMeta?.rowIndex === row.value?.rowMeta?.rowIndex + 1

      if (row.value && row.value.rowMeta.rowIndex !== undefined && !isSamePosition) {
        await updateRecordOrder(row.value.rowMeta.rowIndex, targetRow.value ? targetRow.value.rowMeta.rowIndex : null)
      }

      row.value = null
      targetRow.value = null
    } catch (error) {
      console.error('Error in mouseUp:', error)
      cancel()
    }
	logger.debug(`<<< Exiting mouseUp(event=${event})`);
  }

  function cancel(): void {
    try {
      isDragging.value = false
      autoScrolling.value = false
      removeClonedElement()

	logger.debug('>>> Entering cancel()');
      if (animationFrameId.value !== null) {
        cancelAnimationFrame(animationFrameId.value)
        animationFrameId.value = null
      }

      window.removeEventListener('mousemove', moveHandler)
      window.removeEventListener('mouseup', mouseUp)
    } catch (error) {
      console.error('Error in cancel:', error)
    }
	logger.debug('<<< Exiting cancel()');
  }

  const getRowTop = (rowIndex: number) => {
	logger.debug(`>>> Entering getRowTop(rowIndex=${rowIndex})`);
	logger.debug(`<<< Exiting getRowTop(rowIndex=${rowIndex})`);
    return rowIndex * rowHeight.value
  }

  const startDragging = (_row: Row, event: MouseEvent) => {
	logger.debug(`>>> Entering startDragging(_row=${_row},event=${event})`);
    try {
      const originalElement = (event.target as HTMLElement).closest(`[data-testid="grid-row-${_row.rowMeta.rowIndex}"]`)
      if (!originalElement) return
	logger.debug(`startDragging(_row=${_row},event=${event}): originalElement → ${originalElement}`);

      row.value = _row
      startRowTop.value = getRowTop(_row.rowMeta.rowIndex) - (gridWrapper.value?.scrollTop || 0)
      mouseStart.value = event.clientY
	logger.debug(`startDragging(_row=${_row},event=${event}): row.value → ${row.value}`);
      draggingTop.value = 32
      targetTop.value = 32
      targetRow.value = null

      clonedElement.value = createClonedElement(originalElement as HTMLElement, _row.rowMeta.rowIndex)
      updateClonePosition(event.clientX)

      // Add opacity effect immediately when starting to drag
      isDragging.value = true

      moveHandler(event)

      window.addEventListener('mousemove', moveHandler)
      window.addEventListener('mouseup', mouseUp)
    } catch (error) {
      console.error('Error in startDragging:', error)
      cancel()
    }
	logger.debug(`<<< Exiting startDragging(_row=${_row},event=${event})`);
  }

  // Cleanup on component unmount
  onUnmounted(() => {
    cancel()
  })

  return {
    startDragging,
    draggingRecord: row,
    cancel,
    isDragging,
    targetTop,
  }
}
