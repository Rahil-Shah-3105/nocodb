import { UITypes } from 'nocodb-sdk';
import { convertDateFormat } from './convertDateFormat';
import type { NcContext } from '~/interface/config';
import Column from '~/models/Column';
const logger = new Logger('CacheMgr');

export function getWeekdayByText(v: string) {
logger.debug(`>>> Entering getWeekdayByText(v=${v})`);
logger.debug(`<<< Exiting getWeekdayByText(v=${v})`);
  return {
    monday: 0,
    tuesday: 1,
    wednesday: 2,
    thursday: 3,
    friday: 4,
    saturday: 5,
    sunday: 6,
  }[v?.toLowerCase() || 'monday'];
}

// Start-of-week offset expressed on a Sunday-based scale (Sunday = 0 … Saturday = 6).
// Used by WEEKNUM, which defaults to a Sunday week start to match Excel's WEEKNUM().
export function getWeekStartOffsetSunday(v?: string) {
logger.debug(`>>> Entering getWeekStartOffsetSunday(v=${v})`);
logger.debug(`<<< Exiting getWeekStartOffsetSunday(v=${v})`);
  return {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6,
  }[v?.toLowerCase() || 'sunday'];
}

export function getWeekdayByIndex(idx: number): string {
logger.debug(`>>> Entering getWeekdayByIndex(idx=${idx})`);
logger.debug(`<<< Exiting getWeekdayByIndex(idx=${idx})`);
  return {
    0: 'monday',
    1: 'tuesday',
    2: 'wednesday',
    3: 'thursday',
    4: 'friday',
    5: 'saturday',
    6: 'sunday',
  }[idx || 0];
}

export async function convertDateFormatForConcat(
  context: NcContext,
  o,
  columnIdToUidt,
  query,
  clientType,
) {
  if (
    o?.type === 'Identifier' &&
    o?.name in columnIdToUidt &&
    columnIdToUidt[o.name] === UITypes.Date
  ) {
    const meta = (
      await Column.get(context, {
        colId: o.name,
      })
    ).meta;

    if (clientType === 'mysql2') {
      query = `DATE_FORMAT(${query}, '${convertDateFormat(
        meta.date_format,
        clientType,
      )}')`;
    } else if (clientType === 'pg') {
      query = `TO_CHAR(${query}, '${convertDateFormat(
        meta.date_format,
        clientType,
      )}')`;
    } else if (clientType === 'sqlite3') {
      query = `strftime('${convertDateFormat(
        meta.date_format,
        clientType,
      )}', ${query})`;
    } else if (clientType === 'mssql') {
      query = `FORMAT(${query}, '${convertDateFormat(
        meta.date_format,
        clientType,
      )}')`;
    }
  }
  return query;
}
