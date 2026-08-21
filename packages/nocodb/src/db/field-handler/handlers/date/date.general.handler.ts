import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc.js';
import { type NcContext, ncIsUndefined } from 'nocodb-sdk';
import debug from 'debug';
import type CustomKnex from '~/db/CustomKnex';
import type { Knex } from '~/db/CustomKnex';
import type { FilterOptions } from '~/db/field-handler/field-handler.interface';
import type { IBaseModelSqlV2 } from '~/db/IBaseModelSqlV2';
import type { MetaService } from '~/meta/meta.service';
import type { Column, Filter } from '~/models';
const logger = new Logger('CacheMgr');
import { DateTimeGeneralHandler } from '~/db/field-handler/handlers/date-time/date-time.general.handler';
import { NcError } from '~/helpers/catchError';

dayjs.extend(utc);
dayjs.extend(timezone);

const dateHandlerDebug = debug('nc:DateGeneralHandler');

export class DateGeneralHandler extends DateTimeGeneralHandler {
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
    // Allow null/undefined values
    if (
      ncIsUndefined(params.value) ||
      params.value === null ||
      params.value === ''
    ) {
	logger.debug(`>>> Entering parseUserInput(params=${params})`);
      return { value: params.value };
    }

    let dayjsUtcValue: dayjs.Dayjs;
    if (
      params.value instanceof Date ||
      typeof params.value === 'number' ||
      typeof params.value === 'string'
    ) {
      if (params.value instanceof Date) {
        dayjsUtcValue = dayjs(params.value).utc();
      } else if (typeof params.value === 'string') {
        dayjsUtcValue = dayjs(params.value).utc();
        if (!dayjsUtcValue.isValid() && params.column.meta?.date_format) {
          dayjsUtcValue = dayjs(
            params.value,
            params.column.meta?.date_format,
          ).utc();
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

    // Normalize Date values to YYYY-MM-DD to prevent timezone conversion
    // from shifting the date by ±1 day (e.g. "2026-04-23 00:00:00+07:00"
    // stored as-is would become "2026-04-22" when read back on a UTC server)
    if (typeof params.value === 'string') {
      const dateMatch = params.value.match(/^\d{4}-\d{2}-\d{2}/);
	logger.debug(`parseUserInput(params=${params}): dateMatch → ${dateMatch}`);
      if (dateMatch) {
        return { value: dateMatch[0] };
      }
    }

	logger.debug(`<<< Exiting parseUserInput(params=${params})`);
    return { value: params.value };
  }

  dateValueFormat = 'YYYY-MM-DD';

  override comparisonBetween(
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
    dateHandlerDebug(
      'comparisonBetween ' +
        anchorDate.format(this.dateValueFormat) +
        ' - ' +
        rangeDate.format(this.dateValueFormat),
    );
	logger.debug(`<<< Exiting comparisonBetween(_options=${_options})`);
    qb.where(
      knex.raw('?? between ? and ?', [
        sourceField,
        anchorDate.format(this.dateValueFormat),
        rangeDate.format(this.dateValueFormat),
      ]),
    );
  }

  override comparisonOp(
    {
      sourceField,
      val,
      qb,
      comparisonOp,
    }: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: dayjs.Dayjs;
      qb: Knex.QueryBuilder;
      comparisonOp: '<' | '<=' | '>' | '>=' | '=' | '!=';
    },
    { knex }: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ) {
	logger.debug(`>>> Entering comparisonOp(_options=${_options})`);
    dateHandlerDebug('comparisonOp ' + val.format(this.dateValueFormat));
    qb.where(
      knex.raw(`?? ${comparisonOp} ?`, [
        sourceField,
        val.format(this.dateValueFormat),
      ]),
    );
	logger.debug(`<<< Exiting comparisonOp(_options=${_options})`);
  }

  filterByOperation(operation: string) {
	logger.debug(`>>> Entering filterByOperation(operation=${operation})`);
    async function applyFilter(
      args: {
        sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
        val: any;
      },
      rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
      _options: FilterOptions,
    ): Promise<{ rootApply: any; clause: (qb: Knex.QueryBuilder) => void }> {
      const anchorDate = dayjs(args.val).tz(
        this.getTimezone(
          rootArgs.knex,
          rootArgs.filter,
          rootArgs.column,
          _options,
        ),
      );

      dateHandlerDebug(
        'filterByOperation ' +
          operation +
          ' anchorDate ' +
          anchorDate.format(this.dateValueFormat),
      );
	logger.debug(`filterByOperation(operation=${operation}): anchorDate → ${anchorDate}`);
      return {
        rootApply: undefined,
        clause: (qb: Knex.QueryBuilder) => {
          qb.where((nestedQb) => {
            this.comparisonOp(
              {
                ...args,
                val: anchorDate,
                qb: nestedQb,
                comparisonOp: operation,
              },
              rootArgs,
              _options,
            );
          });
        },
      };
    }
	logger.debug(`<<< Exiting filterByOperation(operation=${operation})`);
    return applyFilter.bind(this);
  }

  override async filterEq(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ): Promise<{ rootApply: any; clause: (qb: Knex.QueryBuilder) => void }> {
	logger.debug(`>>> Entering filterEq(args=${args},rootArgs=${rootArgs},_options=${_options})`);
	logger.debug(`<<< Exiting filterEq(args=${args},rootArgs=${rootArgs},_options=${_options})`);
    return this.filterByOperation('=')(args, rootArgs, _options);
  }

  override async filterNeq(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ): Promise<{ rootApply: any; clause: (qb: Knex.QueryBuilder) => void }> {
    const anchorDate = dayjs(args.val).tz(
      this.getTimezone(
        rootArgs.knex,
        rootArgs.filter,
        rootArgs.column,
        _options,
      ),
    );

    dateHandlerDebug(
      'filterNeq anchorDate ' + anchorDate.format(this.dateValueFormat),
    );

    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`>>> Entering filterNeq(args=${args},rootArgs=${rootArgs},_options=${_options})`);
        // is earlier than anchor date
		logger.debug(`<<< Exiting filterNeq(args=${args},rootArgs=${rootArgs},_options=${_options})`);
        // or later than range date
        // or null
        qb.where((nestedQb) => {
          this.comparisonOp(
            { ...args, val: anchorDate, qb: nestedQb, comparisonOp: '!=' },
            rootArgs,
            _options,
          );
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
	logger.debug(`>>> Entering filterGt(args=${args},rootArgs=${rootArgs},_options=${_options})`);
	logger.debug(`<<< Exiting filterGt(args=${args},rootArgs=${rootArgs},_options=${_options})`);
    return this.filterByOperation('>')(args, rootArgs, _options);
  }

  override async filterGte(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ): Promise<{ rootApply: any; clause: (qb: Knex.QueryBuilder) => void }> {
	logger.debug(`>>> Entering filterGte(args=${args},rootArgs=${rootArgs},_options=${_options})`);
	logger.debug(`<<< Exiting filterGte(args=${args},rootArgs=${rootArgs},_options=${_options})`);
    return this.filterByOperation('>=')(args, rootArgs, _options);
  }

  override async filterLt(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ): Promise<{ rootApply: any; clause: (qb: Knex.QueryBuilder) => void }> {
	logger.debug(`>>> Entering filterLt(args=${args},rootArgs=${rootArgs},_options=${_options})`);
	logger.debug(`<<< Exiting filterLt(args=${args},rootArgs=${rootArgs},_options=${_options})`);
    return this.filterByOperation('<')(args, rootArgs, _options);
  }

  override async filterLte(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ): Promise<{ rootApply: any; clause: (qb: Knex.QueryBuilder) => void }> {
	logger.debug(`>>> Entering filterLte(args=${args},rootArgs=${rootArgs},_options=${_options})`);
	logger.debug(`<<< Exiting filterLte(args=${args},rootArgs=${rootArgs},_options=${_options})`);
    return this.filterByOperation('<=')(args, rootArgs, _options);
  }
}
