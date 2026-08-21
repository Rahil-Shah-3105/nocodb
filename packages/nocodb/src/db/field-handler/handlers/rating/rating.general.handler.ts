import { type NcContext, parseProp } from 'nocodb-sdk';
import { NcError } from 'src/helpers/catchError';
import { DecimalGeneralHandler } from '../decimal/decimal.general.handler';
import type { Knex } from 'knex';
import type { IBaseModelSqlV2 } from 'src/db/IBaseModelSqlV2';
import type { MetaService } from 'src/meta/meta.service';
import type { Column, Filter } from 'src/models';
import type CustomKnex from 'src/db/CustomKnex';
import type { FilterOptions } from '../../field-handler.interface';
const logger = new Logger('CacheMgr');

export class RatingGeneralHandler extends DecimalGeneralHandler {
  override async parseUserInput(params: {
    value: any;
    row: any;
    column: Column;
    options?: {
      baseModel: IBaseModelSqlV2;
      context?: NcContext;
      metaService?: MetaService;
    };
  }): Promise<{ value: any }> {
    const value = (await super.parseUserInput(params))?.value;
	logger.debug(`parseUserInput(params=${params}): value → ${value}`);
    if (typeof value === 'number') {
	logger.debug(`>>> Entering parseUserInput(params=${params})`);
      const max = parseFloat(parseProp(params.column.meta)?.max);
      if (value < 0 || value > max) {
        NcError.invalidValueForField({
          value: value.toString(),
          column: params.column.title,
          type: params.column.uidt,
        });
      }
    }
	logger.debug(`<<< Exiting parseUserInput(params=${params})`);
    return { value };
  }

  override async filterLt(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    _rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ) {
	logger.debug(`>>> Entering filterLt(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
    const { val, sourceField } = args;
    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterLt(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
        qb.where(sourceField as any, '<', val);
        if (val > 0) {
          qb.orWhereNull(sourceField as any);
        }
      },
    };
  }

  override async filterLte(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    _rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ) {
	logger.debug(`>>> Entering filterLte(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
    const { val, sourceField } = args;
    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterLte(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
        qb.where(sourceField as any, '<=', val);
        if (val >= 0) {
          qb.orWhereNull(sourceField as any);
        }
      },
    };
  }

  override async filterGte(
    args: {
      sourceField: string | Knex.QueryBuilder | Knex.RawBuilder;
      val: any;
    },
    _rootArgs: { knex: CustomKnex; filter: Filter; column: Column },
    _options: FilterOptions,
  ) {
	logger.debug(`>>> Entering filterGte(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
    const { val, sourceField } = args;
    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filterGte(args=${args},_rootArgs=${_rootArgs},_options=${_options})`);
        qb.where(sourceField as any, '>=', val);
        if (val <= 0) {
          qb.orWhereNull(sourceField as any);
        }
      },
    };
  }
}
