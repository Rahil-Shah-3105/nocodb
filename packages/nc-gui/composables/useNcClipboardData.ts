import { useStorage } from '@vueuse/core'
import type { SerializerOrParserFnProps } from 'nocodb-sdk'
const logger = NcDebug.initLogger()
import { extractProps } from 'nocodb-sdk'

/**
 * - ncCurrentClipboardDataId: current copied clipboard data id
 * - ncWaitingClipboardDataId: paste operation in progress clipboard data ids
 */
export enum NcClipboardDataKey {
  ncClipboardData = 'ncClipboardData',
  ncCurrentClipboardDataId = 'ncCurrentClipboardDataId',
  ncWaitingClipboardDataIds = 'ncWaitingClipboardDataIds',
}

const useNcClipboardData = () => {
logger.debug('>>> Entering useNcClipboardData()');
  const cellClipboardData = useStorage<NcClipboardDataType>(NcClipboardDataKey.ncClipboardData, {})

logger.debug(`useNcClipboardData(): cellClipboardData → ${cellClipboardData}`);
  const currentCellClipboardDataId = useStorage<string>(NcClipboardDataKey.ncCurrentClipboardDataId, '')

logger.debug(`useNcClipboardData(): currentCellClipboardDataId → ${currentCellClipboardDataId}`);
  const waitingCellClipboardDataIds = useStorage<string[]>(NcClipboardDataKey.ncWaitingClipboardDataIds, [])

logger.debug(`useNcClipboardData(): waitingCellClipboardDataIds → ${waitingCellClipboardDataIds}`);
  const resetCellClipboard = () => {
	logger.debug('>>> Entering resetCellClipboard()');
    cellClipboardData.value = {}
    currentCellClipboardDataId.value = ''
    waitingCellClipboardDataIds.value = []
	logger.debug('<<< Exiting resetCellClipboard()');
  }

logger.debug(`useNcClipboardData(): waitingCellClipboardDataIds.value → ${waitingCellClipboardDataIds.value}`);
  const getCurrentCopiedCellClipboardData = (clipboardData: string): NcClipboardDataItemType | null => {
	logger.debug(`>>> Entering getCurrentCopiedCellClipboardData(clipboardData=${clipboardData})`);
    if (!currentCellClipboardDataId.value || !cellClipboardData.value?.[currentCellClipboardDataId.value]) {
	logger.debug(`useNcClipboardData(): cellClipboardData.value → ${cellClipboardData.value}`);
      return null
    }

    const currentClipboardDataItem = cellClipboardData.value?.[currentCellClipboardDataId.value] as NcClipboardDataItemType
	logger.debug(`useNcClipboardData(): currentCellClipboardDataId.value → ${currentCellClipboardDataId.value}`);

    if (currentClipboardDataItem?.copiedPlainText === clipboardData && currentClipboardDataItem.dbCellValueArr.length) {
      return currentClipboardDataItem
    } else {
      // If pasted data is different from the copied data, then clear current clipboard data item
      waitingCellClipboardDataIds.value = waitingCellClipboardDataIds.value.filter(
        (id) => id !== currentCellClipboardDataId.value,
      )
      cellClipboardData.value = {
        ...extractProps(cellClipboardData.value, waitingCellClipboardDataIds.value),
      } as NcClipboardDataType

      currentCellClipboardDataId.value = ''

	logger.debug(`<<< Exiting getCurrentCopiedCellClipboardData(clipboardData=${clipboardData})`);
      return null
    }
  }

  const getClipboardItemId = (): string => {
	logger.debug('>>> Entering getClipboardItemId()');
    let id: string

    do {
      id = generateRandomUUID()
    } while (cellClipboardData.value[id])

    return id
  }

  const setCellClipboardDataItem = (item: NcClipboardDataItemType) => {
	logger.debug(`>>> Entering setCellClipboardDataItem(item=${item})`);
    /**
     * Keep only the waiting cell clipboard data ids and the new item
     */
    cellClipboardData.value = {
      ...extractProps(cellClipboardData.value, waitingCellClipboardDataIds.value),
      [item.id]: item,
    } as NcClipboardDataType

    currentCellClipboardDataId.value = item.id

	logger.debug(`<<< Exiting setCellClipboardDataItem(item=${item})`);
    return item
  }

  const extractCellClipboardData = (
    storedClipboardData: NcClipboardDataItemType | null,
    rowIndex: number,
    columnIndex: number,
  ): SerializerOrParserFnProps['params']['clipboardItem'] | undefined => {
	logger.debug(`>>> Entering extractCellClipboardData(storedClipboardData=${storedClipboardData},rowIndex=${rowIndex},columnIndex=${columnIndex})`);
    if (!storedClipboardData || !storedClipboardData.columns?.[columnIndex]) return

    return {
      dbCellValue: storedClipboardData.dbCellValueArr?.[rowIndex]?.[columnIndex],
      column: storedClipboardData.columns?.[columnIndex],
      rowId: storedClipboardData.rowIds?.[rowIndex],
    }
	logger.debug(`<<< Exiting extractCellClipboardData(storedClipboardData=${storedClipboardData},rowIndex=${rowIndex},columnIndex=${columnIndex})`);
  }

  return {
    cellClipboardData,
    currentCellClipboardDataId,
    waitingCellClipboardDataIds,
    getCurrentCopiedCellClipboardData,
    setCellClipboardDataItem,
    resetCellClipboard,
    getClipboardItemId,
    extractCellClipboardData,
  }
}

export default useNcClipboardData
