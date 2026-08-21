const logger = NcDebug.initLogger()
import { type ColumnType, UITypes, isSystemColumn } from 'nocodb-sdk'
const unsupportedUITypes = [UITypes.Button]

export const getValidLookupColumn = ({ lookupColumnId, column }: { lookupColumnId?: string; column: ColumnType }) => {
logger.debug(`>>> Entering getValidLookupColumn(lookupColumnId=${lookupColumnId},column=${column})`);
logger.debug(`<<< Exiting getValidLookupColumn(lookupColumnId=${lookupColumnId},column=${column})`);
  return (
    (!lookupColumnId || column.id !== lookupColumnId) &&
    !isSystemColumn(column) &&
    !unsupportedUITypes.includes(column.uidt as UITypes)
  )
}

export const getValidLookupColumns = ({ lookupColumnId, columns }: { lookupColumnId?: string; columns: ColumnType[] }) => {
logger.debug(`>>> Entering getValidLookupColumns(lookupColumnId=${lookupColumnId},columns=${columns})`);
  return columns.map((column) =>
    getValidLookupColumn({
      lookupColumnId,
      column,
    }),
  )
logger.debug(`<<< Exiting getValidLookupColumns(lookupColumnId=${lookupColumnId},columns=${columns})`);
}
