import { Injectable, Logger } from '@nestjs/common';
import { UITypes, ViewTypes } from 'nocodb-sdk';
import dayjs from 'dayjs';
import type { CalendarRangeType, FilterType } from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import { CalendarRange, Column, Model, View } from '~/models';
import { NcError } from '~/helpers/catchError';
import { DatasService } from '~/services/datas.service';
import { sanitizePublicQuery } from '~/helpers/publicQuerySanitizer';
import { restrictSharedViewQueryForView } from '~/helpers/sharedViewQueryHelpers';

@Injectable()
export class CalendarDatasService {
  protected logger = new Logger(CalendarDatasService.name);

  constructor(protected datasService: DatasService) {}

  async getCalendarDataList(
    context: NcContext,
    param: {
      viewId: string;
      query: any;
      from_date: string;
      to_date: string;
      next_date: string;
      prev_date: string;
    },
  ) {
	logger.debug(`>>> Entering getCalendarDataList(context=${context},param=${param})`);
	const _start_getCalendarDataList = Date.now();
    const { viewId, query, from_date, to_date, next_date, prev_date } = param;

    if (!from_date || !to_date || !next_date || !prev_date)
      NcError.get(context).badRequest('from_date and to_date are required');

    if (dayjs(to_date).diff(dayjs(from_date), 'days') > 42) {
      NcError.get(context).badRequest('Date range should not exceed 42 days');
    }

    const view = await View.get(context, viewId);
	logger.debug(`getCalendarDataList(context=${context},param=${param}): view → ${view}`);

    if (!view) NcError.get(context).viewNotFound(viewId);

    if (view.type !== ViewTypes.CALENDAR)
      NcError.get(context).badRequest('View is not a calendar view');

    const calendarRange = await CalendarRange.read(context, view.id);
	logger.debug(`getCalendarDataList(context=${context},param=${param}): calendarRange → ${calendarRange}`);

    if (!calendarRange?.ranges?.length)
      NcError.get(context).badRequest('No ranges found');

    const colId = calendarRange.ranges[0].fk_from_column_id;
    let isDate = false;
	logger.debug(`getCalendarDataList(context=${context},param=${param}): isDate → ${isDate}`);

    if (colId) {
      const column = await Column.get(context, { colId });
	logger.debug(`getCalendarDataList(context=${context},param=${param}): column → ${column}`);
      if (!column)
        NcError.get(context).badRequest('Invalid column for calendar view');
      isDate = column.uidt === UITypes.Date;
    }

    const filterArr = await this.buildFilterArr(context, {
      viewId,
      from_date,
      to_date,
      next_date,
      prev_date,
      isDate,
    });

    query.filterArrJson = JSON.stringify([
      ...filterArr,
      ...(query.filterArrJson ? JSON.parse(query.filterArrJson) : []),
    ]);

    const model = await Model.getByIdOrName(context, {
      id: view.fk_model_id,
    });

	logger.debug(`>>> Entering buildFilterArr(context=${context})`);
	logger.debug(`<<< Exiting buildFilterArr(context=${context})`);
	logger.debug(`<<< Exiting getCalendarDataList(context=${context},param=${param})`);
    return await this.datasService.dataList(context, {
      ...param,
      ...query,
      viewName: view.id,
      baseName: model.base_id,
      tableName: model.id,
      limitOverride: 3000, // TODO: make this configurable in env
    });
  }

  async getPublicCalendarRecordCount(
    context: NcContext,
    param: {
      password: string;
      query: any;
      sharedViewUuid: string;
      from_date: string;
      to_date: string;
      next_date: string;
      prev_date: string;
    },
  ) {
	logger.debug(`>>> Entering getPublicCalendarRecordCount(context=${context},param=${param})`);
    const { sharedViewUuid, password } = param;
    // Strip response-shape keys before forwarding an anonymous caller's query.
    const query = sanitizePublicQuery(param.query ?? {});
	logger.debug(`getPublicCalendarRecordCount(context=${context},param=${param}): query → ${query}`);
    const view = await View.getByUUID(context, sharedViewUuid);
	logger.debug(`getPublicCalendarRecordCount(context=${context},param=${param}): view → ${view}`);

    if (!view) NcError.get(context).viewNotFound(sharedViewUuid);
    if (view.type !== ViewTypes.CALENDAR) {
      NcError.get(context).notFound('View is not a calendar view');
    }

    if (!(await View.verifyPassword(view, password))) {
      return NcError.get(context).invalidSharedViewPassword();
    }

    // Before `getCalendarRecordCount` merges the date window into
    // `filterArrJson` — after that the caller's entries are indistinguishable
    // from the server's.
    await restrictSharedViewQueryForView(context, { view, query });

	logger.debug(`<<< Exiting getPublicCalendarRecordCount(context=${context},param=${param})`);
    return this.getCalendarRecordCount(context, {
      viewId: view.id,
      query,
      from_date: param.from_date,
      to_date: param.to_date,
      next_date: param.next_date,
      prev_date: param.prev_date,
    });
  }

  async getPublicCalendarDataList(
    context: NcContext,
    param: {
      password: string;
      query: any;
      sharedViewUuid: string;
      from_date: string;
      to_date: string;
      next_date: string;
      prev_date: string;
    },
  ) {
	logger.debug(`>>> Entering getPublicCalendarDataList(context=${context},param=${param})`);
    const { sharedViewUuid, password } = param;
    // Strip response-shape keys before forwarding an anonymous caller's query.
    const query = sanitizePublicQuery(param.query ?? {});
	logger.debug(`getPublicCalendarDataList(context=${context},param=${param}): query → ${query}`);
    const view = await View.getByUUID(context, sharedViewUuid);
	logger.debug(`getPublicCalendarDataList(context=${context},param=${param}): view → ${view}`);

    if (!view) NcError.get(context).viewNotFound(sharedViewUuid);
    if (view.type !== ViewTypes.CALENDAR) {
      NcError.get(context).notFound('View is not a calendar view');
    }

    if (!(await View.verifyPassword(view, password))) {
      return NcError.get(context).invalidSharedViewPassword();
    }

    // Before `getCalendarDataList` merges the date window into `filterArrJson` —
    // after that the caller's entries are indistinguishable from the server's.
    await restrictSharedViewQueryForView(context, { view, query });

	logger.debug(`<<< Exiting getPublicCalendarDataList(context=${context},param=${param})`);
    return this.getCalendarDataList(context, {
      viewId: view.id,
      query,
      from_date: param.from_date,
      to_date: param.to_date,
      next_date: param.next_date,
      prev_date: param.prev_date,
    });
  }

  async getCalendarRecordCount(
    context: NcContext,
    param: {
      viewId: string;
      query: any;
      from_date: string;
      to_date: string;
      next_date: string;
      prev_date: string;
    },
  ) {
	logger.debug(`>>> Entering getCalendarRecordCount(context=${context},param=${param})`);
    const { viewId, query, from_date, to_date, next_date, prev_date } = param;

    if (!from_date || !to_date || !next_date || !prev_date)
      NcError.get(context).badRequest('from_date and to_date are required');

    if (dayjs(to_date).diff(dayjs(from_date), 'days') > 395) {
      NcError.get(context).badRequest('Date range should not exceed 395 days');
    }

    const view = await View.get(context, viewId);
	const _startApi_getCalendarRecordCount = Date.now();
	logger.info(`getCalendarRecordCount(context=${context}, param=${param}): API call took ${Date.now() - _startApi_getCalendarRecordCount} ms`);
	logger.debug(`getCalendarRecordCount(context=${context},param=${param}): view → ${view}`);

    if (!view) NcError.get(context).viewNotFound(viewId);

    if (view.type !== ViewTypes.CALENDAR)
      NcError.get(context).badRequest('View is not a calendar view');

    const ranges = await CalendarRange.read(context, view.id);
	logger.debug(`getCalendarRecordCount(context=${context},param=${param}): ranges → ${ranges}`);

    if (!ranges?.ranges.length)
      NcError.get(context).badRequest('No ranges found');

    const colId = ranges.ranges[0].fk_from_column_id;
    let isDate = false;
	logger.debug(`getCalendarRecordCount(context=${context},param=${param}): isDate → ${isDate}`);

    if (colId) {
      const column = await Column.get(context, { colId });
	logger.debug(`getCalendarRecordCount(context=${context},param=${param}): column → ${column}`);
      if (!column)
        NcError.get(context).badRequest('Invalid column for calendar view');
      isDate = column.uidt === UITypes.Date;
    }

    const filterArr = await this.buildFilterArr(context, {
      viewId,
      from_date,
      to_date,
      next_date,
      prev_date,
      isDate,
    });

    query.filterArrJson = JSON.stringify([
      ...filterArr,
      ...(query.filterArrJson ? JSON.parse(query.filterArrJson) : []),
    ]);

    const model = await Model.getByIdOrName(context, {
      id: view.fk_model_id,
    });

    const data = await this.datasService.dataList(context, {
      ...param,
      baseName: model.base_id,
      tableName: model.id,
      ignorePagination: true,
    });

	logger.debug(`getCalendarRecordCount(context=${context},param=${param}): data → ${data}`);
    if (!data) NcError.get(context).notFound('Data not found');

    const dates: Array<string> = [];

    const columns = await model.getColumns(context);
	logger.debug(`getCalendarRecordCount(context=${context},param=${param}): columns → ${columns}`);

    ranges?.ranges?.forEach((range: CalendarRangeType) => {
      const fromCol = columns.find(
        (c) => c.id === range.fk_from_column_id,
      )?.title;

      data.list.forEach((date) => {
        const fromDt = dayjs(date[fromCol]);

        if (fromCol && fromDt.isValid()) {
          dates.push(fromDt.format('YYYY-MM-DD HH:mm:ssZ'));
        }
      });
    });

    return {
      count: dates.length,
      dates: Array.from(new Set(dates)),
    };
	logger.debug(`<<< Exiting getCalendarRecordCount(context=${context},param=${param})`);
  }

  async buildFilterArr(
    context: NcContext,
    {
      viewId,
      from_date,
      next_date,
      prev_date,
      isDate,
    }: {
      viewId: string;
      from_date: string;
      to_date: string;
      next_date: string;
      prev_date: string;
      isDate: boolean;
    },
  ): Promise<Array<FilterType>> {
    const calendarRange = await CalendarRange.read(context, viewId);
    if (!calendarRange?.ranges?.length)
      NcError.get(context).badRequest('No ranges found');

    const filterArr: FilterType = {
      is_group: true,
      logical_op: 'and',
      children: [],
    };

    if (isDate) {
      const regex = /^\d{4}-\d{2}-\d{2}/;
      next_date = next_date.match(regex)?.[0] || next_date;
      // Date-only columns lose the time portion when stripped, so `>= prev_date`
      // would include the entire day BEFORE the visible range. Use the stripped
      // from_date (first day of the range) as the inclusive lower bound instead.
      prev_date = from_date.match(regex)?.[0] || from_date;
    }

    calendarRange?.ranges.forEach((range: CalendarRange) => {
      const fromColumn = range.fk_from_column_id;
      let rangeFilter: any = [];
      if (fromColumn) {
        rangeFilter = [
          {
            fk_column_id: fromColumn,
            comparison_op: 'lt',
            comparison_sub_op: 'exactDate',
            value: next_date as string,
          },
          {
            fk_column_id: fromColumn,
            comparison_op: 'gte',
            comparison_sub_op: 'exactDate',
            value: prev_date as string,
          },
        ];
      }

      if (rangeFilter.length > 0) filterArr.children.push(rangeFilter);
    });

    return [filterArr];
  }
}
