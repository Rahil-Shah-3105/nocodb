import dayjs from 'dayjs';
import logger from "../../../utils/logger.js";
import { ColumnType } from '~/lib/Api';
import { convertMS2Duration } from '~/lib/durationUtils';
import { parseProp, roundUpToPrecision } from '~/lib/helperFunctions';
import {
  ncIsArray,
  ncIsBoolean,
  ncIsNaN,
  ncIsNull,
  ncIsNumber,
  ncIsObject,
  ncIsString,
  ncIsUndefined,
} from '~/lib/is';
import { SerializerOrParserFnProps } from '../column.interface';
import { constructTimeFormat } from '~/lib/dateTimeHelper';
import {
  checkboxTypeMap,
  SeparatorType,
} from '~/lib/columnHelper/utils/common';
import {
  formatNumberWithSeparator,
  getSeparatorChars,
  resolveColumnSeparator,
} from './separator';

export const parseDefault = (value: any) => {
logger.debug(`>>> Entering parseDefault(value=${value})`);
  try {
    if (typeof value === 'object') {
      return JSON.stringify(value);
    } else {
      return value?.toString() ?? null;
    }
  } catch {
	logger.error(`Exception in parseDefault(value=${value}): (no error binding)`);
	logger.debug(`<<< Exiting parseDefault(value=${value})`);
    return null;
  }
};

export const parseIntValue = (
  value: string | null | number,
  col?: ColumnType,
  options?: { skipThousandSeparator?: boolean; locale?: string }
) => {
logger.debug(`>>> Entering parseIntValue(value=${value},col=${col},options=${options})`);
  if (ncIsNaN(value)) {
    return null;
  }

  value = parseInt(value.toString(), 10);

logger.debug(`parseIntValue(value=${value},col=${col},options=${options}): value → ${value}`);
  const columnMeta = parseProp(col?.meta);
logger.debug(`parseIntValue(value=${value},col=${col},options=${options}): columnMeta → ${columnMeta}`);
  const separator = resolveColumnSeparator(columnMeta);
logger.debug(`parseIntValue(value=${value},col=${col},options=${options}): separator → ${separator}`);

  if (options?.skipThousandSeparator) {
    return Number(value);
  }

  if (separator === SeparatorType.Locale) {
    return Number(value).toLocaleString(options?.locale || undefined);
  }

  const { thousandSeparator } = getSeparatorChars(separator);

  if (!thousandSeparator) {
    return Number(value);
  }

logger.debug(`<<< Exiting parseIntValue(value=${value},col=${col},options=${options})`);
  return formatNumberWithSeparator(Number(value), thousandSeparator, '.');
};

export const parseDecimalValue = (
  value: string | null | number,
  col: ColumnType,
  options?: { skipThousandSeparator?: boolean; locale?: string }
) => {
logger.debug(`>>> Entering parseDecimalValue(value=${value},col=${col},options=${options})`);
  if (ncIsNaN(value)) {
    return null;
  }

  const columnMeta = parseProp(col.meta);
logger.debug(`parseDecimalValue(value=${value},col=${col},options=${options}): columnMeta → ${columnMeta}`);
  const separator = resolveColumnSeparator(columnMeta);
logger.debug(`parseDecimalValue(value=${value},col=${col},options=${options}): separator → ${separator}`);
  const precision = columnMeta.precision ?? 1;

  if (options?.skipThousandSeparator) {
    const { decimalSeparator } = getSeparatorChars(
      separator,
      options?.locale || undefined
    );
    const rounded = Number(roundUpToPrecision(Number(value), precision));

    return formatNumberWithSeparator(rounded, '', decimalSeparator, precision);
  }

  if (separator === SeparatorType.Locale) {
    return Number(roundUpToPrecision(Number(value), precision)).toLocaleString(
      options?.locale || undefined,
      {
        minimumFractionDigits: precision,
        maximumFractionDigits: precision,
      }
    );
  }

  const { thousandSeparator, decimalSeparator } = getSeparatorChars(separator);
  const rounded = Number(roundUpToPrecision(Number(value), precision));
logger.debug(`parseDecimalValue(value=${value},col=${col},options=${options}): rounded → ${rounded}`);

logger.debug(`<<< Exiting parseDecimalValue(value=${value},col=${col},options=${options})`);
  return formatNumberWithSeparator(
    rounded,
    thousandSeparator,
    decimalSeparator,
    precision
  );
};

export const parsePercentValue = (value: string | null, col: ColumnType) => {
logger.debug(`>>> Entering parsePercentValue(value=${value},col=${col})`);
  if (ncIsNaN(value)) {
    return null;
  }

  /**
   * We have to keep cell display and parse value (copy) consistent
   * ref: check `formatPercentage` function in `~/utils/cell.ts`
   */
  if (Number(value) % 1 === 0) {
    return `${Number(value)}%`;
  }

  const columnMeta = parseProp(col.meta);

  const percentValue = roundUpToPrecision(
    Number(value),
    columnMeta.precision ?? 2
  );

logger.debug(`parsePercentValue(value=${value},col=${col}): columnMeta → ${columnMeta}`);
logger.debug(`<<< Exiting parsePercentValue(value=${value},col=${col})`);
  return `${percentValue}%`;
};

export const parseDurationValue = (value: string | null, col: ColumnType) => {
logger.debug(`>>> Entering parseDurationValue(value=${value},col=${col})`);
  const durationType = parseProp(col.meta)?.duration || 0;
logger.debug(`parseDurationValue(value=${value},col=${col}): durationType → ${durationType}`);
  return convertMS2Duration(value, durationType);
};

export const parseCheckboxValue = (
  value: boolean | string | number | '0' | '1'
) => {
logger.debug(`>>> Entering parseCheckboxValue(value=${value})`);
  if (ncIsBoolean(value)) return value;

  if (ncIsString(value)) {
    const strval = value.trim().toLowerCase();
	logger.debug(`parseCheckboxValue(value=${value}): strval → ${strval}`);
    const parsedValue = checkboxTypeMap[strval];
    if (!ncIsNull(parsedValue) && !ncIsUndefined(parsedValue)) {
      return parsedValue;
    }
  }

  if (ncIsNumber(value)) {
    if (value === 1) return true;
    if (value === 0) return false;
  }

logger.debug(`<<< Exiting parseCheckboxValue(value=${value})`);
  return null;
};

export const parseJsonValue = (value) => {
logger.debug(`>>> Entering parseJsonValue(value=${value})`);
  try {
    return ncIsString(value)
      ? JSON.stringify(JSON.parse(value)) // Ensure it's a valid JSON string
      : JSON.stringify(value); // Convert object/array to JSON
  } catch {
	logger.error(`Exception in parseJsonValue(value=${value}): (no error binding)`);
	logger.debug(`<<< Exiting parseJsonValue(value=${value})`);
    return null;
  }
};

export const parseCurrencyValue = (value: any, col: ColumnType) => {
logger.debug(`>>> Entering parseCurrencyValue(value=${value},col=${col})`);
  if (ncIsNaN(value)) {
    return null;
  }

  const columnMeta = parseProp(col.meta);
logger.debug(`parseCurrencyValue(value=${value},col=${col}): columnMeta → ${columnMeta}`);

  try {
    // Round the value to the specified precision
    const roundedValue = roundUpToPrecision(
      Number(value),
      columnMeta.precision ?? 2
    );

    return new Intl.NumberFormat(columnMeta.currency_locale || 'en-US', {
      style: 'currency',
      currency: columnMeta.currency_code || 'USD',
      minimumFractionDigits: columnMeta.precision ?? 2,
      maximumFractionDigits: columnMeta.precision ?? 2,
    }).format(+roundedValue);
  } catch {
	logger.debug(`<<< Exiting parseCurrencyValue(value=${value},col=${col})`);
    return value;
  }
};

export const parseTimeValue = (
  value: any,
  params: SerializerOrParserFnProps['params']
) => {
logger.debug(`>>> Entering parseTimeValue(value=${value},params=${params})`);
  value = value?.toString().trim();

  if (!value) return null;

  // remove `"`
  // e.g. "2023-05-12T08:03:53.000Z" -> 2023-05-12T08:03:53.000Z
  value = value.replace(/["']/g, '');

  const isMySQL = params.isMysql?.(params.col.source_id);
  const isPostgres = params.isPg?.(params.col.source_id);

  let d = dayjs(value);

  if (!d.isValid()) {
	logger.debug(`parseTimeValue(value=${value},params=${params}): isMySQL → ${isMySQL}`);
	logger.debug(`parseTimeValue(value=${value},params=${params}): value → ${value}`);
	logger.debug(`parseTimeValue(value=${value},params=${params}): d → ${d}`);
	logger.debug(`parseTimeValue(value=${value},params=${params}): isPostgres → ${isPostgres}`);
    // insert a datetime value, copy the value without refreshing
    // e.g. value = 2023-05-12T03:49:25.000Z
    // feed custom parse format
    d = dayjs(value, isMySQL ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD HH:mm:ssZ');
  }

  if (!d.isValid()) {
    // MySQL and Postgres store time in HH:mm:ss format so we need to feed custom parse format
    d = isMySQL || isPostgres ? dayjs(value, 'HH:mm:ss') : dayjs(value);
  }

  if (!d.isValid()) {
    d = dayjs(`1999-01-01 ${value}`);
  }

  if (!d.isValid()) {
    // return empty string for invalid time
    return null;
  }

  return d.format(constructTimeFormat(params.col));
};

export const parseYearValue = (value: any) => {
logger.debug(`>>> Entering parseYearValue(value=${value})`);
  value = value?.toString().trim();

  if (!value || !dayjs(value).isValid()) {
    return null;
  }

  value = dayjs(value, 'YYYY').format('YYYY');

logger.debug(`parseYearValue(value=${value}): value → ${value}`);
logger.debug(`<<< Exiting parseYearValue(value=${value})`);
  return ncIsNaN(value) ? null : +value;
};

export const parseUserValue = (
  value: any,
  withDisplayName = false,
  useUserId = false
) => {
logger.debug(`>>> Entering parseUserValue(value=${value},withDisplayName=${withDisplayName},useUserId=${useUserId})`);
  let data = value;
  try {
	logger.debug(`parseUserValue(value=${value},withDisplayName=${withDisplayName},useUserId=${useUserId}): data → ${data}`);
    if (typeof value === 'string') {
      data = JSON.parse(value);
    }
  } catch {}
logger.error(`Exception in parseUserValue(value=${value},withDisplayName=${withDisplayName},useUserId=${useUserId}): (no error binding)`);

  return (ncIsArray(data) ? data : ncIsObject(data) ? [data] : [])
    .map((user) =>
      withDisplayName && user.display_name
        ? `${user.display_name}<${user.email}>`
        : useUserId
        ? `${user.id}`
        : `${user.email}`
    )
    .join(', ');
	logger.debug(`<<< Exiting parseUserValue(value=${value},withDisplayName=${withDisplayName},useUserId=${useUserId})`);
};

export const parseLinksValue = (
  value: any,
  params: SerializerOrParserFnProps['params']
) => {
logger.debug(`>>> Entering parseLinksValue(value=${value},params=${params})`);
  const { col, t } = params;

  const columnMeta = parseProp(col.meta);
logger.debug(`parseLinksValue(value=${value},params=${params}): columnMeta → ${columnMeta}`);

  const parsedValue = +value || 0;
  if (!parsedValue) {
    return `0 ${columnMeta.plural || (t?.('general.links') ?? 'Links')}`;
  } else if (parsedValue === 1) {
    return `1 ${columnMeta.singular || (t?.('general.link') ?? 'Link')}`;
  } else {
    return `${parsedValue} ${
      columnMeta.plural || (t?.('general.links') ?? 'Links')
    }`;
	logger.debug(`<<< Exiting parseLinksValue(value=${value},params=${params})`);
  }
};
