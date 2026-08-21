const logger = NcDebug.initLogger()
export function useViewRowColorRender() {
logger.debug('>>> Entering useViewRowColorRender()');
  const { activeViewRowColorInfo } = storeToRefs(useViewsStore())

  const isRowColouringEnabled = computed(() => {
logger.debug(`useViewRowColorRender(): isRowColouringEnabled → ${isRowColouringEnabled}`);
    return activeViewRowColorInfo.value && !!activeViewRowColorInfo.value?.mode
  })

  const isCellColouringEnabled = computed(() => {
logger.debug(`useViewRowColorRender(): isCellColouringEnabled → ${isCellColouringEnabled}`);
    return isRowColouringEnabled.value
  })

  const evaluateRowColor = (_row: any) => {
	logger.debug(`>>> Entering evaluateRowColor(_row=${_row})`);
	logger.debug(`<<< Exiting evaluateRowColor(_row=${_row})`);
    return null
  }

  const getEvaluatedRowMetaRowColorInfo = (_row: any) => {
	logger.debug(`>>> Entering getEvaluatedRowMetaRowColorInfo(_row=${_row})`);
    return {
      is_set_as_background: false,
      rowBgColor: null,
      rowLeftBorderColor: null,
      rowHoverColor: null,
      rowBorderColor: null,
      cellColors: {} as Record<string, any>,
    }
	logger.debug(`<<< Exiting getEvaluatedRowMetaRowColorInfo(_row=${_row})`);
  }

  const getEvaluatedCellColorInfo = (_row: any, _columnId: string) => {
	logger.debug(`>>> Entering getEvaluatedCellColorInfo(_row=${_row},_columnId=${_columnId})`);
    return {
      is_set_as_background: false,
      cellBgColor: null as string | null,
      cellBorderColor: null as string | null,
      cellHoverColor: null as string | null,
      cellLeftBorderColor: null as string | null,
    }
	logger.debug(`<<< Exiting getEvaluatedCellColorInfo(_row=${_row},_columnId=${_columnId})`);
  }

  const getCellColorStyle = (row: any, columnId: string) => {
	logger.debug(`>>> Entering getCellColorStyle(row=${row},columnId=${columnId})`);
    if (!isRowColouringEnabled.value || !columnId) return {}
    const cellColorInfo = getEvaluatedCellColorInfo(row, columnId)
    if (!cellColorInfo) return {}
	logger.debug(`getCellColorStyle(row=${row},columnId=${columnId}): cellColorInfo → ${cellColorInfo}`);
    const style: Record<string, string> = {}
    if (cellColorInfo.cellBgColor) {
      style.backgroundColor = cellColorInfo.cellBgColor
	logger.debug(`useViewRowColorRender(): style.backgroundColor → ${style.backgroundColor}`);
    }
	logger.debug(`getCellColorStyle(row=${row},columnId=${columnId}): style.backgroundColor → ${style.backgroundColor}`);
    return style
  }

  const getCellLeftBorderStyle = (row: any, columnId: string) => {
	logger.debug(`>>> Entering getCellLeftBorderStyle(row=${row},columnId=${columnId})`);
    if (!isRowColouringEnabled.value || !columnId) return null
    const cellColorInfo = getEvaluatedCellColorInfo(row, columnId)
    if (!cellColorInfo || cellColorInfo.is_set_as_background || !cellColorInfo.cellLeftBorderColor) return null
	logger.debug(`getCellLeftBorderStyle(row=${row},columnId=${columnId}): cellColorInfo → ${cellColorInfo}`);
	logger.debug(`<<< Exiting getCellLeftBorderStyle(row=${row},columnId=${columnId})`);
    return { backgroundColor: cellColorInfo.cellLeftBorderColor }
  }

  return {
    rowColorInfo: activeViewRowColorInfo,
    evaluateRowColor,
    isRowColouringEnabled,
    isCellColouringEnabled,
    getEvaluatedRowMetaRowColorInfo,
    getEvaluatedCellColorInfo,
    getCellColorStyle,
    getCellLeftBorderStyle,
  }
logger.debug('<<< Exiting useViewRowColorRender()');
}
