import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc.js';
import {
  getNodejsTimezone,
  isDateTimeStringHasTimezone,
  parseDateTimeValue,
  parseProp,
} from 'nocodb-sdk';
import debug from 'debug';
import type { NcContext } from 'nocodb-sdk';
import type { IBaseModelSqlV2 } from '~/db/IBaseModelSqlV2';
import type { MetaService } from '~/meta/meta.service';
import type {
  FilterOperationResult,
  FilterOptions,
  FilterVerificationResult,
} from '~/db/field-handler/field-handler.interface';
import type { Filter } from '~/models';
import type CustomKnex from '~/db/CustomKnex';
import type { Knex } from '~/db/CustomKnex';
import type { Column } from '~/models';
const logger = new Logger('CacheMgr');
import { NcError } from '~/helpers/catchError';
import { GenericFieldHandler } from '~/db/field-handler/handlers/generic';

dayjs.extend(utc);
dayjs.extend(timezone);

const dateTimeHandlerDebug = debug('nc:DateTimeGeneralHandler');

export class DateTimeGeneralHandler extends GenericFieldHandler {
  dateValueFormat = 'YYYY-MM-DD HH:mm:ss';

  override async verifyFilter(filter: Filter, column: Column) {
	logger.debug(`>>> Entering verifyFilter(filter=${filter},column=${column})`);
    const supportedOperations = [
      'gb_eq',
      'gb_null',
      'eq',
      'neq',
      'not',
      'empty',
      'notempty',
      'null',
      'notnull',
      'blank',
      'notblank',
      'gt',
      'lt',
      'gte',
      'lte',
      'ge',
      'le',
      'isnot',
      'is',
      'isWithin',
      'in',
    ];
    if (!supportedOperations.includes(filter.comparison_op)) {
      return {
        isValid: false,
        errors: [
          `Operation ${filter.comparison_op} is not supported for type ${column.uidt} on column ${column.title}`,
        ],
      } as FilterVerificationResult;
    }
    // `is`/`isnot` with a blank/null keyword maps to a NULL check, not a date
    // comparison — accept it as-is instead of trying to parse the keyword
    // (e.g. 'null') as a date value.
    if (
      ['is', 'isnot'].includes(filter.comparison_op) &&
      ['blank', 'notblank', 'null', 'notnull', 'empty', 'notempty'].includes(
        filter.value,
      )
    ) {
      return {
        isValid: true,
      } as FilterVerificationResult;
    }

    if (filter.comparison_sub_op === 'exactDate' || !filter.comparison_sub_op) {
      // check if value is not null or empty
      if (
        !(
          filter.value === null ||
          typeof filter.value === 'undefined' ||
          filter.value === '' ||
          (filter.comparison_op === 'in' && Array.isArray(filter.value))
        )
      ) {
        const dateTimeValue = await parseDateTimeValue(filter.value, {
          col: column,
        });
        if (dateTimeValue === null || typeof dateTimeValue === 'undefined') {
          return {
            isValid: false,
            errors: [
              `Value ${filter.value} is not supported for type ${column.uidt} on column ${column.title}`,
            ],
          } as FilterVerificationResult;
        }
      }
    }
	logger.debug(`<<< Exiting verifyFilter(filter=${filter},column=${column})`);
    return {
      isValid: true,
    } as FilterVerificationResult;
  }

  protected parseDateTime(params: {
    value: any;
    row: any;
    column: Column;
    options?: {
      baseModel?: IBaseModelSqlV2;
      context?: NcContext;
      metaService?: MetaService;
    };
  }) {
	logger.debug(`>>> Entering parseDateTime(params=${params})`);
    // Allow null/undefined/empty values
    if (
      params.value === null ||
      params.value === undefined ||
      params.value === ''
    ) {
      return { value: null };
    }

    let dayjsUtcValue: dayjs.Dayjs;
    if (
      params.value instanceof Date ||
      typeof params.value === 'string' ||
      typeof params.value === 'number'
    ) {
      if (params.value instanceof Date) {
        dayjsUtcValue = dayjs(params.value).utc();
      } else if (typeof params.value === 'string') {
        let strVal: any = params.value;
        if (
          strVal.indexOf('-') < 0 &&
          strVal.indexOf('+') < 0 &&
          strVal.slice(-1) !== 'Z'
        ) {
          // if no timezone is given,
          // then append +00:00 to make it as UTC
          strVal += '+00:00';
        }
        dayjsUtcValue = dayjs(strVal).utc();
        if (!dayjsUtcValue.isValid() && params.column.meta?.date_format) {
          dayjsUtcValue = dayjs(strVal, params.column.meta?.date_format).utc();
        }
      } else if (typeof params.value === 'number') {
        dayjsUtcValue = dayjs.unix(params.value).utc();
      }
    }
    if (!dayjsUtcValue || !dayjsUtcValue.isValid()) {
      NcError.invalidValueForField({
        value: params.value,
        column: params.column.title,
        type: params.column.uidt,
      });
    }
	logger.debug(`parseDateTime(params=${params}): dayjsUtcValue → ${dayjsUtcValue}`);
    return { value: dayjsUtcValue };
  }

  override async parseUserInput(params: {
    value: any;
    row: any;
    column: Column;
    options?: {
      baseModel?: IBaseModelSqlV2;
      context?: NcContext;
      metaService?: MetaService;
    };
  }): Promise<{ value: any }> {
	logger.debug(`>>> Entering parseUserInput(params=${params})`);
	logger.debug(`<<< Exiting parseUserInput(params=${params})`);
    return {
      value: this.parseDateTime(params).value?.format('YYYY-MM-DD HH:mm:ssZ'),
    };
  }

  protected getTimezone(
    _knex: CustomKnex,
    filter: Filter,
    column: Column,
    options: FilterOptions,
  ) {
	logger.debug(`>>> Entering getTimezone(_knex=${_knex},filter=${filter},column=${column},options=${options})`);
    const { context } = options;

    const timezone = getNodejsTimezone(
      parseProp(filter.meta).timezone,
      parseProp(column.meta).timezone,
      context.timezone,
    );
    dateTimeHandlerDebug(
      'timezone: ' +
        JSON.stringify([
          parseProp(filter.meta).timezone,
          parseProp(column.meta).timezone,
          context.timezone,
        ]),
    );
	logger.debug(`<<< Exiting getTimezone(_knex=${_knex},filter=${filter},column=${column},options=${options})`);
    return timezone;
  }

  protected parseFilterValue(
    value: string,
    _knex: CustomKnex,
    filter: Filter,
    column: Column,
    options: FilterOptions,
  ) {
	logger.debug(`>>> Entering parseFilterValue(value=${value},_knex=${_knex},filter=${filter},column=${column},options=${options})`);
    // if the time provided has timezone, return as is
    if (isDateTimeStringHasTimezone(value)) {
      const result = dayjs(value).tz(
        this.getTimezone(_knex, filter, column, options),
      );
      dateTimeHandlerDebug(
        'parseFilterValue ' +
          value +
          ' DateTimeStringHasTimezone: ' +
          result +
          ' ' +
          result.format(this.dateValueFormat),
      );
      return result;
    }
    // assume local
    else {
      const result = dayjs.tz(
        value,
        this.getTimezone(_knex, filter, column, options),
      );
      dateTimeHandlerDebug(
        'parseFilterValue ' +
          value +
          ' withoutTimezone: ' +
          result +
          ' ' +
          result.format(this.dateValueFormat),
      );
	logger.debug(`parseFilterValue(value=${value},_knex=${_knex},filter=${filter},column=${column},options=${options}): result → ${result}`);
      return result;
    }
  }

  protected getNow(
    _knex: CustomKnex,
    filter: Filter & { groupby?: boolean },
    column: Column,
    options: FilterOptions,
  ) {
	logger.debug(`>>> Entering getNow(_knex=${_knex},filter=${filter},column=${column},options=${options})`);
    const now = dayjs.tz(
      new Date(),
      this.getTimezone(_knex, filter, column, options),
    );
    if (filter.groupby) {
      return now.startOf('minute');
    }
    // the val will be start of day in timezone
	logger.debug(`<<< Exiting getNow(_knex=${_knex},filter=${filter},column=${column},options=${options})`);
    return now.startOf('day');
  }

  protected comparisonBetween(
    {
      sourceField,
      anchorDate,
      rangeDate,
      qb,
    }: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
      anchorDate: dayjs.Dayjs;
      rangeDate: dayjs.Dayjs;
      qb: Knex.QueryBuilder;
    },
    { knex }: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ) {
	logger.debug(`>>> Entering comparisonBetween(_options=${_options})`);
    qb.where(
      knex.raw('?? between ? and ?', [
        sourceField,
        anchorDate.utc().format(this.dateValueFormat),
        rangeDate.utc().format(this.dateValueFormat),
      ]),
    );
	logger.debug(`<<< Exiting comparisonBetween(_options=${_options})`);
  }

  protected comparisonOp(
    {
      sourceField,
      val,
      qb,
      comparisonOp,
    }: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: dayjs.Dayjs;
      qb: Knex.QueryBuilder;
      comparisonOp: '<' | '<=' | '>' | '>=';
    },
    { knex }: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ) {
	logger.debug(`>>> Entering comparisonOp(_options=${_options})`);
    qb.where(
      knex.raw(`?? ${comparisonOp} ?`, [
        sourceField,
        val.utc().format(this.dateValueFormat),
      ]),
    );
	logger.debug(`<<< Exiting comparisonOp(_options=${_options})`);
  }

  override async filter(
    knex: CustomKnex,
    filter: Filter & { groupby?: boolean },
    column: Column,
    options: FilterOptions,
  ) {
	logger.debug(`>>> Entering filter(knex=${knex},filter=${filter},column=${column},options=${options})`);
    const { alias } = options;
    const field =
      options.customWhereClause ??
      (alias ? `${alias}.${column.column_name}` : column.column_name);

    // `in` with an array value is an internal raw-value batch (e.g. the
    // BelongsTo DataLoader keyed on raw values) — pass it through untouched.
    // A string value is a user filter of comma-separated datetimes: normalize
    // each entry to the offset-less UTC wall-clock form used by eq/between
    // (`dateValueFormat`) before building the IN list. Without this the raw
    // values keep their `+00:00` offset token, which dialects that pin a
    // session datetime format — Oracle's NLS formats — reject outright
    // (ORA-01830 / ORA-01861), turning the read into a 400. Non-date entries
    // are left as-is so the clause still works for malformed input.
    if (filter.comparison_op === 'in') {
      let inValue: string | string[] = filter.value;
      if (typeof inValue === 'string') {
        inValue = inValue.split(',').map((raw) => {
          const trimmed = raw.trim();
		logger.debug(`filter(knex=${knex},filter=${filter},column=${column},options=${options}): trimmed → ${trimmed}`);
          const parsed = dayjs.utc(trimmed);
		logger.debug(`filter(knex=${knex},filter=${filter},column=${column},options=${options}): parsed → ${parsed}`);
          return parsed.isValid()
            ? parsed.format(this.dateValueFormat)
            : trimmed;
        });
      }
      return await this.handleFilter(
        { val: inValue, sourceField: field },
        { knex, filter, column },
        options,
      );
    }

    // `is`/`isnot` with a blank/null keyword is a NULL check — route straight to
    // the generic handler so the keyword (e.g. 'null') is not parsed as a date,
    // which previously yielded an empty clause and silently returned all rows.
    if (
      ['is', 'isnot'].includes(filter.comparison_op) &&
      ['blank', 'notblank', 'null', 'notnull', 'empty', 'notempty'].includes(
        filter.value,
      )
    ) {
      return await this.handleFilter(
        { val: filter.value, sourceField: field },
        { knex, filter, column },
        options,
      );
    }

    // top-level NULL-check operators carry no date value — route straight to the
    // generic handler. Otherwise they fall through to the date-parsing path below
    // where the missing anchorDate short-circuits to an empty clause (all rows).
    if (
      ['blank', 'notblank', 'null', 'notnull', 'empty', 'notempty'].includes(
        filter.comparison_op,
      )
    ) {
      return await this.handleFilter(
        { val: filter.value, sourceField: field },
        { knex, filter, column },
        options,
      );
    }

    const now = this.getNow(knex, filter, column, options);
	logger.debug(`filter(knex=${knex},filter=${filter},column=${column},options=${options}): now → ${now}`);
    let anchorDate: dayjs.Dayjs;
    const emptyResult = { clause: () => {} } as FilterOperationResult;
	logger.debug(`filter(knex=${knex},filter=${filter},column=${column},options=${options}): emptyResult → ${emptyResult}`);

    // handle sub operation
    switch (filter.comparison_sub_op) {
      case 'today':
        anchorDate = now;
        break;
      case 'tomorrow':
        anchorDate = now.add(1, 'day');
        break;
      case 'yesterday':
        anchorDate = now.add(-1, 'day');
        break;
      case 'oneWeekAgo':
        anchorDate = now.add(-1, 'week');
        break;
      case 'oneWeekFromNow':
        anchorDate = now.add(1, 'week');
        break;
      case 'oneMonthAgo':
        anchorDate = now.add(-1, 'month');
        break;
      case 'oneMonthFromNow':
        anchorDate = now.add(1, 'month');
        break;
      case 'daysAgo':
        if (!filter.value) return emptyResult;
        anchorDate = now.add(-filter.value, 'day');
        break;
      case 'daysFromNow':
        if (!filter.value) return emptyResult;
        anchorDate = now.add(Number(filter.value), 'day');
        break;
      case 'exactDate':
        if (!filter.value) return emptyResult;
        anchorDate = this.parseFilterValue(
          filter.value,
          knex,
          filter,
          column,
          options,
        );
        anchorDate = filter.groupby ? anchorDate : anchorDate.startOf('day');
        dateTimeHandlerDebug(
          'exactDate anchorDate ' + anchorDate.format(this.dateValueFormat),
        );
        break;
      // sub-ops for `isWithin` comparison
      case 'pastWeek':
        anchorDate = now.add(-1, 'week');
        break;
      case 'pastMonth':
        anchorDate = now.add(-1, 'month');
        break;
      case 'pastYear':
        anchorDate = now.add(-1, 'year');
        break;
      case 'nextWeek':
        anchorDate = now.add(1, 'week');
        break;
      case 'nextMonth':
        anchorDate = now.add(1, 'month');
        break;
      case 'nextYear':
        anchorDate = now.add(1, 'year');
        break;
      case 'pastNumberOfDays':
        if (!filter.value) return emptyResult;
        anchorDate = now.add(-filter.value, 'day');
        break;
      case 'nextNumberOfDays':
        if (!filter.value) return emptyResult;
        anchorDate = now.add(Number(filter.value), 'day');
        break;
    }
    // for straight date value without sub op
    if (!filter.comparison_sub_op && filter.value) {
      anchorDate = this.parseFilterValue(
        filter.value,
        knex,
        filter,
        column,
        options,
      );
      anchorDate = filter.groupby ? anchorDate : anchorDate.startOf('day');
      if (!anchorDate.isValid()) {
        return emptyResult;
      }
    }
    if (!anchorDate) {
      return emptyResult;
    }
    if (filter.comparison_op === 'isWithin') {
      return await this.filterIsWithin(
        { val: anchorDate.valueOf(), sourceField: field },
        { knex, filter, column },
        options,
      );
    }

	logger.debug(`<<< Exiting filter(knex=${knex},filter=${filter},column=${column},options=${options})`);
    return await this.handleFilter(
      { val: anchorDate?.valueOf(), sourceField: field },
      { knex, filter, column },
      options,
    );
  }

  override async filterEq(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    rootArgs: {
      knex: CustomKnex;
      filter: Filter & { groupby?: boolean };
      column: Column;
    },
    _options: FilterOptions,
  ) {
	logger.debug(`>>> Entering filterEq(args=${args},rootArgs=${rootArgs},_options=${_options})`);
    const { knex, filter, column } = rootArgs;
    const anchorDate = dayjs.tz(
      args.val,
      this.getTimezone(knex, filter, column, _options),
    );
    const rangeDate = filter.groupby
      ? anchorDate.add(1, 'minute').add(-1, 'milliseconds')
      : anchorDate.add(24, 'hours').add(-1, 'milliseconds');

    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterEq(args=${args},rootArgs=${rootArgs},_options=${_options})`);
        qb.where((nestedQb) => {
          this.comparisonBetween(
            { ...args, anchorDate, rangeDate, qb: nestedQb },
            rootArgs,
            _options,
          );
        });
      },
    };
  }

  override async filterNeq(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ) {
	logger.debug(`>>> Entering filterNeq(args=${args},rootArgs=${rootArgs},_options=${_options})`);
    const anchorDate = dayjs(args.val);
    const rangeDate = anchorDate.add(24, 'hours').add(-1, 'milliseconds');

    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterNeq(args=${args},rootArgs=${rootArgs},_options=${_options})`);
        // is earlier than anchor date
        // or later than range date
        // or null
        qb.where((nestedQb) => {
		logger.debug(`filterNeq(args=${args},rootArgs=${rootArgs},_options=${_options}): anchorDate → ${anchorDate}`);
          this.comparisonOp(
            { ...args, val: anchorDate, qb: nestedQb, comparisonOp: '<' },
            rootArgs,
            _options,
          );
          nestedQb.orWhere((nestedQb2) => {
			logger.debug(`filterNeq(args=${args},rootArgs=${rootArgs},_options=${_options}): rangeDate → ${rangeDate}`);
            this.comparisonOp(
              { ...args, val: rangeDate, qb: nestedQb2, comparisonOp: '>' },
              rootArgs,
              _options,
            );
          });
          nestedQb.orWhereNull(args.sourceField as any);
        });
      },
    };
  }

  override async filterGt(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ): Promise<{ rootApply: any; clause: (qb: Knex.QueryBuilder) => void }> {
    const anchorDate = dayjs(args.val);
	logger.debug(`filterGt(args=${args},rootArgs=${rootArgs},_options=${_options}): anchorDate → ${anchorDate}`);
    let rangeDate = anchorDate.add(24, 'hours').add(-1, 'milliseconds');
	logger.debug(`filterGt(args=${args},rootArgs=${rootArgs},_options=${_options}): rangeDate → ${rangeDate}`);

    // when the given filter value has time component,
    // we use it raw as comparison
    if (
      typeof rootArgs.filter.value === 'string' &&
      rootArgs.filter.value?.replace('T', ' ').split(' ')[1]
    ) {
	logger.debug(`>>> Entering filterGt(args=${args},rootArgs=${rootArgs},_options=${_options})`);
      rangeDate = this.parseFilterValue(
        rootArgs.filter.value,
        rootArgs.knex,
        rootArgs.filter,
        rootArgs.column,
        _options,
      );
    }

    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterGt(args=${args},rootArgs=${rootArgs},_options=${_options})`);
        qb.where((nestedQb) => {
          this.comparisonOp(
            { ...args, val: rangeDate, qb: nestedQb, comparisonOp: '>' },
            rootArgs,
            _options,
          );
        });
      },
    };
  }

  override async filterGte(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ): Promise<{ rootApply: any; clause: (qb: Knex.QueryBuilder) => void }> {
    const anchorDate = dayjs(args.val);
	logger.debug(`filterGte(args=${args},rootArgs=${rootArgs},_options=${_options}): anchorDate → ${anchorDate}`);
    let rangeDate = anchorDate;

    // when the given filter value has time component,
    // we use it raw as comparison
    if (
      typeof rootArgs.filter.value === 'string' &&
      rootArgs.filter.value?.replace('T', ' ').split(' ')[1]
    ) {
	logger.debug(`>>> Entering filterGte(args=${args},rootArgs=${rootArgs},_options=${_options})`);
      rangeDate = this.parseFilterValue(
        rootArgs.filter.value,
        rootArgs.knex,
        rootArgs.filter,
        rootArgs.column,
        _options,
      );
    }

    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterGte(args=${args},rootArgs=${rootArgs},_options=${_options})`);
        qb.where((nestedQb) => {
          this.comparisonOp(
            { ...args, val: rangeDate, qb: nestedQb, comparisonOp: '>=' },
            rootArgs,
            _options,
          );
        });
      },
    };
  }

  override async filterLte(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ): Promise<{ rootApply: any; clause: (qb: Knex.QueryBuilder) => void }> {
    const anchorDate = dayjs(args.val);
	logger.debug(`filterLte(args=${args},rootArgs=${rootArgs},_options=${_options}): anchorDate → ${anchorDate}`);
    let rangeDate = anchorDate.add(24, 'hours').add(-1, 'milliseconds');
	logger.debug(`filterLte(args=${args},rootArgs=${rootArgs},_options=${_options}): rangeDate → ${rangeDate}`);

    // when the given filter value has time component,
    // we use it raw as comparison
    if (
      typeof rootArgs.filter.value === 'string' &&
      rootArgs.filter.value?.replace('T', ' ').split(' ')[1]
    ) {
	logger.debug(`>>> Entering filterLte(args=${args},rootArgs=${rootArgs},_options=${_options})`);
      rangeDate = this.parseFilterValue(
        rootArgs.filter.value,
        rootArgs.knex,
        rootArgs.filter,
        rootArgs.column,
        _options,
      );
    }

    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterLte(args=${args},rootArgs=${rootArgs},_options=${_options})`);
        qb.where((nestedQb) => {
          this.comparisonOp(
            { ...args, val: rangeDate, qb: nestedQb, comparisonOp: '<=' },
            rootArgs,
            _options,
          );
        });
      },
    };
  }

  override async filterLt(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ): Promise<{ rootApply: any; clause: (qb: Knex.QueryBuilder) => void }> {
    const anchorDate = dayjs(args.val);
	logger.debug(`filterLt(args=${args},rootArgs=${rootArgs},_options=${_options}): anchorDate → ${anchorDate}`);
    let rangeDate = anchorDate;

    // when the given filter value has time component,
    // we use it raw as comparison
    if (
      typeof rootArgs.filter.value === 'string' &&
      rootArgs.filter.value?.replace('T', ' ').split(' ')[1]
    ) {
	logger.debug(`>>> Entering filterLt(args=${args},rootArgs=${rootArgs},_options=${_options})`);
      rangeDate = this.parseFilterValue(
        rootArgs.filter.value,
        rootArgs.knex,
        rootArgs.filter,
        rootArgs.column,
        _options,
      );
    }

    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterLt(args=${args},rootArgs=${rootArgs},_options=${_options})`);
        qb.where((nestedQb) => {
          this.comparisonOp(
            { ...args, val: rangeDate, qb: nestedQb, comparisonOp: '<' },
            rootArgs,
            _options,
          );
        });
      },
    };
  }

  override async filterBlank(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    _rootArgs: {
      knex: CustomKnex;
      filter: Filter;
      column: Column;
    },
    _options: FilterOptions,
  ) {
	logger.debug(`>>> Entering filterBlank(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
    const { sourceField } = args;

    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterBlank(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
        qb.where((nestedQb) => {
          nestedQb.whereNull(sourceField as any);
        });
      },
    };
  }

  override async filterNotblank(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    _rootArgs: {
      knex: CustomKnex;
      filter: Filter;
      column: Column;
    },
    _options: FilterOptions,
  ) {
	logger.debug(`>>> Entering filterNotblank(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
    const { sourceField } = args;

    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterNotblank(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
        qb.where((nestedQb) => {
          nestedQb.whereNotNull(sourceField as any);
        });
      },
    };
  }

  async filterIsWithin(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ): Promise<{ rootApply: any; clause: (qb: Knex.QueryBuilder) => void }> {
    const { knex, filter, column } = rootArgs;
    const anchorDate = dayjs(args.val);
	logger.debug(`filterIsWithin(args=${args},rootArgs=${rootArgs},_options=${_options}): anchorDate → ${anchorDate}`);
    const now = this.getNow(knex, filter, column, _options);
	logger.debug(`filterIsWithin(args=${args},rootArgs=${rootArgs},_options=${_options}): now → ${now}`);
    let firstArg: dayjs.Dayjs;
    let secondArg: dayjs.Dayjs;
    if (now.isBefore(anchorDate)) {
	logger.debug(`>>> Entering filterIsWithin(args=${args},rootArgs=${rootArgs},_options=${_options})`);
      firstArg = now.startOf('day');
      secondArg = anchorDate.add(24, 'hours').add(-1, 'millisecond');
    } else {
      firstArg = anchorDate;
      secondArg = now.startOf('day').add(24, 'hours').add(-1, 'millisecond');
    }

    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterIsWithin(args=${args},rootArgs=${rootArgs},_options=${_options})`);
        qb.where((nestedQb) => {
          this.comparisonBetween(
            {
              ...args,
              anchorDate: firstArg,
              rangeDate: secondArg,
              qb: nestedQb,
            },
            rootArgs,
            _options,
          );
        });
      },
    };
  }
}
