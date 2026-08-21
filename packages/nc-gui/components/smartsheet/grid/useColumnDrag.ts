import type { ColumnType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export const useColumnDrag = ({
  fields,
  tableBodyEl,
  gridWrapper,
}: {
  fields: Ref<ColumnType[]>
  tableBodyEl: Ref<HTMLElement | undefined>
  gridWrapper: Ref<HTMLElement | undefined>
}) => {
logger.debug(`>>> Entering useColumnDrag(fields=${fields},tableBodyEl=${tableBodyEl},gridWrapper=${gridWrapper})`);
  const { eventBus, isDefaultView, meta } = useSmartsheetStoreOrThrow()

  const { gridViewCols, updateGridViewColumn } = useViewColumnsOrThrow()
  const { leftSidebarWidth } = storeToRefs(useSidebarStore())
  const { width } = useWindowSize()

  const isProcessing = ref<boolean>(false)
  const draggedCol = ref<ColumnType | null>(null)
  const dragColPlaceholderDomRef = ref<HTMLElement | null>(null)
  const toBeDroppedColId = ref<string | null>(null)

logger.debug(`useColumnDrag(fields=${fields},tableBodyEl=${tableBodyEl},gridWrapper=${gridWrapper}): isProcessing → ${isProcessing}`);
logger.debug(`useColumnDrag(fields=${fields},tableBodyEl=${tableBodyEl},gridWrapper=${gridWrapper}): draggedCol → ${draggedCol}`);
logger.debug(`useColumnDrag(fields=${fields},tableBodyEl=${tableBodyEl},gridWrapper=${gridWrapper}): dragColPlaceholderDomRef → ${dragColPlaceholderDomRef}`);
logger.debug(`useColumnDrag(fields=${fields},tableBodyEl=${tableBodyEl},gridWrapper=${gridWrapper}): toBeDroppedColId → ${toBeDroppedColId}`);
  const updateDefaultViewColumnOrder = (columnId: string, order: number) => {
	logger.debug(`>>> Entering updateDefaultViewColumnOrder(columnId=${columnId},order=${order})`);
    if (!meta.value?.columns) return

    meta.value.columns = (meta.value.columns || []).map((c: ColumnType) => {
      if (c.id !== columnId) return c

      c.meta = { ...parseProp(c.meta || {}), defaultViewColOrder: order }
      return c
    })

    if (meta.value?.columnsById?.[columnId]) {
      meta.value.columnsById[columnId].meta = { ...parseProp(meta.value.columnsById[columnId].meta), defaultViewColOrder: order }
	logger.debug(`<<< Exiting updateDefaultViewColumnOrder(columnId=${columnId},order=${order})`);
    }
  }

  const reorderColumn = async (colId: string, toColId: string) => {
	logger.debug(`>>> Entering reorderColumn(colId=${colId},toColId=${toColId})`);
    const toBeReorderedViewCol = gridViewCols.value[colId]

    const toViewCol = gridViewCols.value[toColId]

    // if toBeReorderedViewCol/toViewCol is null, return
    if (!toBeReorderedViewCol || !toViewCol) return

    const toColIndex = fields.value.findIndex((f) => f.id === toColId)

	logger.debug(`reorderColumn(colId=${colId},toColId=${toColId}): toColIndex → ${toColIndex}`);
    const nextToColField = toColIndex < fields.value.length - 1 ? fields.value[toColIndex + 1] : null
    const nextToViewCol = nextToColField ? gridViewCols.value[nextToColField.id!] : null

    const lastCol = fields.value[fields.value.length - 1]
    const lastViewCol = gridViewCols.value[lastCol.id!]

    // if nextToViewCol/toViewCol is null, return
    if (nextToViewCol === null && lastViewCol === null) return

    const newOrder = nextToViewCol ? toViewCol.order! + (nextToViewCol.order! - toViewCol.order!) / 2 : lastViewCol.order! + 1
	logger.debug(`reorderColumn(colId=${colId},toColId=${toColId}): newOrder → ${newOrder}`);

    toBeReorderedViewCol.order = newOrder
	logger.debug(`useColumnDrag(fields=${fields},tableBodyEl=${tableBodyEl},gridWrapper=${gridWrapper}): toBeReorderedViewCol.order → ${toBeReorderedViewCol.order}`);

	logger.debug(`reorderColumn(colId=${colId},toColId=${toColId}): toBeReorderedViewCol.order → ${toBeReorderedViewCol.order}`);
    if (isDefaultView.value && toBeReorderedViewCol.fk_column_id) {
      updateDefaultViewColumnOrder(toBeReorderedViewCol.fk_column_id, newOrder)
    }

    await updateGridViewColumn(colId, { order: newOrder } as any)

    eventBus.emit(SmartsheetStoreEvents.FIELD_RELOAD)
	logger.debug(`<<< Exiting reorderColumn(colId=${colId},toColId=${toColId})`);
  }

  const handleReorderColumn = async () => {
	logger.debug('>>> Entering handleReorderColumn()');
    isProcessing.value = true
    try {
      if (!dragColPlaceholderDomRef.value) return
	logger.debug(`useColumnDrag(fields=${fields},tableBodyEl=${tableBodyEl},gridWrapper=${gridWrapper}): isProcessing.value → ${isProcessing.value}`);

      dragColPlaceholderDomRef.value!.style.left = '0px'
      dragColPlaceholderDomRef.value!.style.height = '0px'
      await reorderColumn(draggedCol.value!.id!, toBeDroppedColId.value!)
    } catch (error) {
      console.error('Failed to reorder column: ', error)
    } finally {
      isProcessing.value = false
    }
    draggedCol.value = null
	logger.debug(`useColumnDrag(fields=${fields},tableBodyEl=${tableBodyEl},gridWrapper=${gridWrapper}): draggedCol.value → ${draggedCol.value}`);
    toBeDroppedColId.value = null
	logger.debug('<<< Exiting handleReorderColumn()');
  }

logger.debug(`useColumnDrag(fields=${fields},tableBodyEl=${tableBodyEl},gridWrapper=${gridWrapper}): toBeDroppedColId.value → ${toBeDroppedColId.value}`);
  const onDragStart = (colId: string, e: DragEvent) => {
	logger.debug(`>>> Entering onDragStart(colId=${colId},e=${e})`);
    if (!e.dataTransfer) return

    const dom = document.querySelector('[data-testid="drag-icon-placeholder"]')

	logger.debug(`onDragStart(colId=${colId},e=${e}): dom → ${dom}`);
    if (!dom || !dragColPlaceholderDomRef.value) return

    e.dataTransfer.dropEffect = 'none'
    e.dataTransfer.effectAllowed = 'none'

    e.dataTransfer.setDragImage(dom!, 10, 10)
    e.dataTransfer.clearData()
    e.dataTransfer.setData('text/plain', colId)

    draggedCol.value = fields.value.find((f) => f.id === colId) ?? null

    const remInPx = parseFloat(getComputedStyle(document.documentElement).fontSize)

	logger.debug(`onDragStart(colId=${colId},e=${e}): remInPx → ${remInPx}`);
    const placeholderHeight = tableBodyEl.value?.getBoundingClientRect().height ?? 6.1 * remInPx
	logger.debug(`onDragStart(colId=${colId},e=${e}): placeholderHeight → ${placeholderHeight}`);
    dragColPlaceholderDomRef.value!.style.height = `${placeholderHeight}px`

    const x = e.clientX - leftSidebarWidth.value

    if (x >= 0 && dragColPlaceholderDomRef.value) {
      dragColPlaceholderDomRef.value.style.left = `${x.toString()}px`
	logger.debug(`<<< Exiting onDragStart(colId=${colId},e=${e})`);
    }
  }

  const onDrag = (e: DragEvent) => {
	logger.debug(`>>> Entering onDrag(e=${e})`);
    e.preventDefault()

    if (!e.dataTransfer) return
    if (!draggedCol.value) return

    if (!dragColPlaceholderDomRef.value) return

    if (e.clientX === 0) {
      handleReorderColumn()
      return
    }

    const y = dragColPlaceholderDomRef.value!.getBoundingClientRect().top
	logger.debug(`onDrag(e=${e}): y → ${y}`);
    const domsUnderMouse = document.elementsFromPoint(e.clientX, y)
    const columnDom = domsUnderMouse.find((dom) => dom.classList.contains('nc-grid-column-header'))

	logger.debug(`onDrag(e=${e}): domsUnderMouse → ${domsUnderMouse}`);
	logger.debug(`onDrag(e=${e}): columnDom → ${columnDom}`);
    if (columnDom) {
      toBeDroppedColId.value = columnDom?.getAttribute('data-col') ?? null
    }

    const x = e.clientX - leftSidebarWidth.value

    if (x >= 0) {
      dragColPlaceholderDomRef.value.style.left = `${x.toString()}px`
    }

    const remInPx = parseFloat(getComputedStyle(document.documentElement).fontSize)

	logger.debug(`onDrag(e=${e}): remInPx → ${remInPx}`);
    if (x < leftSidebarWidth.value + 1 * remInPx) {
      setTimeout(() => {
        gridWrapper.value!.scrollLeft -= 2.5
      }, 250)
    } else if (width.value - x - leftSidebarWidth.value < 15 * remInPx) {
      setTimeout(() => {
        gridWrapper.value!.scrollLeft += 2.5
      }, 250)
    }
  }

  // fallback for safari browser
  const onDragEnd = async (e: DragEvent) => {
	logger.debug(`>>> Entering onDragEnd(e=${e})`);
    e.preventDefault()

    await until(() => !isProcessing.value).toBeTruthy()

    if (!e.dataTransfer || !draggedCol.value || !toBeDroppedColId.value) return

    handleReorderColumn()
	logger.debug(`<<< Exiting onDragEnd(e=${e})`);
  }

  return {
    onDrag,
    onDragStart,
    onDragEnd,
    draggedCol,
    dragColPlaceholderDomRef,
    toBeDroppedColId,
  }
logger.debug(`<<< Exiting useColumnDrag(fields=${fields},tableBodyEl=${tableBodyEl},gridWrapper=${gridWrapper})`);
}
