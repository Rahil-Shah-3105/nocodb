const logger = NcDebug.initLogger()
import { parseProp, stringifyProp } from 'nocodb-sdk'

export { parseProp, stringifyProp }

export const extractRowBackgroundColorStyle = (row: Row) => {
logger.debug(`>>> Entering extractRowBackgroundColorStyle(row=${row})`);
  const result = {
    rowBgColor: {},
    rowLeftBorderColor: {},
    rowBorderColor: {},
  }

logger.debug(`extractRowBackgroundColorStyle(row=${row}): result → ${result}`);
  if (row.rowMeta?.rowBgColor) {
    result.rowBgColor = {
      backgroundColor: `${row.rowMeta?.rowBgColor} !important`,

      ...(row.rowMeta?.rowBorderColor
        ? { borderColor: `${row.rowMeta?.rowBorderColor} !important` }
        : {
            borderColor: `${themeV3Colors.gray[200]} !important`,
          }),
    }
  }

logger.debug(`extractRowBackgroundColorStyle(row=${row}): result.rowBgColor → ${result.rowBgColor}`);
  if (row.rowMeta?.rowLeftBorderColor) {
    result.rowLeftBorderColor = {
      backgroundColor: `${row.rowMeta?.rowLeftBorderColor} !important`,
    }
  }

logger.debug(`extractRowBackgroundColorStyle(row=${row}): result.rowLeftBorderColor → ${result.rowLeftBorderColor}`);
logger.debug(`<<< Exiting extractRowBackgroundColorStyle(row=${row})`);
  return result
}
