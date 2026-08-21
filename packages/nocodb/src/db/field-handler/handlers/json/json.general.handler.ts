import { ncIsNull, ncIsUndefined } from 'nocodb-sdk';
import { NcError } from 'src/helpers/catchError';
import { NC_MAX_TEXT_LENGTH } from 'src/constants';
import type { NcContext } from 'nocodb-sdk';
import type { Knex } from 'knex';
import type CustomKnex from '~/db/CustomKnex';
import type { FilterOptions } from '~/db/field-handler/field-handler.interface';
import type { Column, Filter } from '~/models';
import type { IBaseModelSqlV2 } from 'src/db/IBaseModelSqlV2';
import type { MetaService } from 'src/meta/meta.service';
const logger = new Logger('CacheMgr');
import { GenericFieldHandler } from '~/db/field-handler/handlers/generic';
import { sanitize } from '~/helpers/sqlSanitize';
import { ncIsStringHasValue } from '~/db/field-handler/utils/handlerUtils';

export class JsonGeneralHandler extends GenericFieldHandler {
  /**
   * SQL fragment used to reference the JSON column inside string comparisons.
   * Default is the bare quoted identifier (`??`). Dialects whose JSON type
   * forbids implicit string comparison (e.g. SQL Server's native `json`, which
   * behaves like `xml`) override this to wrap the field in an explicit cast.
   * The single `??` binding is filled with the (already sanitized) field.
   * Receives the column so a dialect can decide per underlying type (e.g. only
   * cast a native `json` column, not an `nvarchar` column manually typed JSON).
   */
  protected fieldExpr(_column?: Column): string {
	logger.debug(`>>> Entering fieldExpr(_column=${_column})`);
	logger.debug(`<<< Exiting fieldExpr(_column=${_column})`);
    return '??';
  }

  override async filter(
    knex: CustomKnex,
    filter: Filter,
    column: Column,
    options: FilterOptions,
  ) {
	logger.debug(`>>> Entering filter(knex=${knex},filter=${filter},column=${column},options=${options})`);
    const { alias } = options;
    const field = sanitize(
      alias ? `${alias}.${column.column_name}` : column.column_name,
    );
    const fieldExpr = this.fieldExpr(column);
    let val = filter.value;

    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filter(knex=${knex},filter=${filter},column=${column},options=${options})`);
        const appendIsNull = () => {
		logger.debug('>>> Entering appendIsNull()');
          qb.where((nestedQb) => {
			logger.debug(`filter(knex=${knex},filter=${filter},column=${column},options=${options}): val → ${val}`);
            nestedQb
              .whereNull(field)
              .orWhere(knex.raw(`${fieldExpr} = '{}'`, [field]))
              .orWhere(knex.raw(`${fieldExpr} = '[]'`, [field]));
          });
		logger.debug('<<< Exiting appendIsNull()');
        };
        const appendIsNotNull = () => {
		logger.debug('>>> Entering appendIsNotNull()');
          qb.whereNotNull(field)
            .whereNot(knex.raw(`${fieldExpr} = '{}'`, [field]))
            .whereNot(knex.raw(`${fieldExpr} = '[]'`, [field]));
			logger.debug('<<< Exiting appendIsNotNull()');
        };

        switch (filter.comparison_op) {
          case 'eq':
            if (!ncIsStringHasValue(val)) {
              qb.where((nestedQb) => {
                nestedQb.whereNull(field);
              });
            } else {
              const { jsonVal, isValidJson } = this.parseJsonValue(val);
              if (isValidJson) {
                qb.where(knex.raw(`${fieldExpr} = ?`, [field, jsonVal]));
              } else {
                qb.where(knex.raw(`${fieldExpr} = ?`, [field, jsonVal]));
              }
            }
            break;

          case 'neq':
          case 'not':
            if (!ncIsStringHasValue(val)) {
              qb.where((nestedQb) => {
                nestedQb.whereNotNull(field);
              });
            } else {
              const { jsonVal, isValidJson } = this.parseJsonValue(val);
              qb.where((nestedQb) => {
                if (isValidJson) {
                  nestedQb.where(
                    knex.raw(`${fieldExpr} != ?`, [field, jsonVal]),
                  );
                } else {
                  nestedQb.where(
                    knex.raw(`${fieldExpr} != ?`, [field, jsonVal]),
                  );
                }
                nestedQb.orWhereNull(field);
              });
            }
            break;

          case 'like':
            val = val ? `%${val}%` : val;
            if (!val) {
              qb.whereNotNull(field);
            } else {
              qb.where(knex.raw(`${fieldExpr} like ?`, [field, val]));
            }
            break;

          case 'nlike':
            if (!ncIsStringHasValue(val)) {
              qb.whereNotNull(field);
            } else {
              val = `%${val}%`;
              qb.where((nestedQb) => {
                nestedQb.where(
                  knex.raw(`${fieldExpr} not like ?`, [field, val]),
                );
                if (val !== '%%') {
                  nestedQb
                    .orWhere(knex.raw(`${fieldExpr} = ?`, [field, '']))
                    .orWhereNull(field);
                } else {
                  nestedQb.orWhereNull(field);
                }
              });
            }
            break;

          case 'blank':
            appendIsNull();
            break;

          case 'notblank':
            appendIsNotNull();
            break;

          case 'is':
            switch (val) {
              case 'null':
              case 'blank':
              case 'empty': {
                appendIsNull();
                break;
              }
              case 'notnull':
              case 'notblank':
              case 'notempty': {
                appendIsNotNull();
                break;
              }
            }
            break;

          case 'isnot':
            switch (val) {
              case 'null':
              case 'blank':
              case 'empty': {
                appendIsNotNull();
                break;
              }
              case 'notnull':
              case 'notblank':
              case 'notempty': {
                appendIsNull();
                break;
              }
            }
            break;

          default:
            NcError._.unsupportedFilterOperation(filter.comparison_op);
        }
      },
    };
logger.info(`filter(knex,filter,column,options)=${knex},${filter},${column},${options}: database operation took ${Date.now() - startTime} ms`);
  }

  protected parseJsonValue(val: any): {
    jsonVal: string;
    isValidJson: boolean;
  } {
    let jsonVal = val;
	logger.debug(`parseJsonValue(val=${val}): jsonVal → ${jsonVal}`);
    let isValidJson = false;
	logger.debug(`parseJsonValue(val=${val}): isValidJson → ${isValidJson}`);
    if (typeof val === 'object' && val !== null) {
	logger.debug(`>>> Entering parseJsonValue(val=${val})`);
      jsonVal = JSON.stringify(val);
      isValidJson = true;
    } else if (typeof val === 'string') {
      try {
        JSON.parse(val);
        jsonVal = val;
        isValidJson = true;
      } catch {
		logger.error(`Exception in parseJsonValue(val=${val}): (no error binding)`);
        jsonVal = val;
      }
    }
	logger.debug(`<<< Exiting parseJsonValue(val=${val})`);
    return { jsonVal, isValidJson };
  }

  override async verifyFilter(filter: Filter, column: Column) {
	logger.debug(`>>> Entering verifyFilter(filter=${filter},column=${column})`);
	logger.debug(`<<< Exiting verifyFilter(filter=${filter},column=${column})`);
    return super.verifyFilter(filter, column);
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
    if (ncIsUndefined(params.value) || ncIsNull(params.value)) {
	logger.debug(`>>> Entering parseUserInput(params=${params})`);
      return { value: params.value };
    }
    const length =
      (typeof params.value === 'string' && params.value.length) ??
      (typeof params.value === 'object' && JSON.stringify(params.value).length);

    if (length > NC_MAX_TEXT_LENGTH) {
      NcError._.valueLengthExceedLimit({
        column: params.column.title,
        type: params.column.uidt,
        length,
        maxLength: NC_MAX_TEXT_LENGTH,
      });
    }
    const parseJsonResult = this.parseJsonValue(params.value);
	logger.debug(`parseUserInput(params=${params}): parseJsonResult → ${parseJsonResult}`);
    if (parseJsonResult.isValidJson) {
      return { value: parseJsonResult.jsonVal };
    } else {
      NcError.invalidValueForField({
        value: params.value,
        column: params.column.title,
        type: params.column.uidt,
      });
    }
  }
}
