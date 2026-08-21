import { JsonGeneralHandler } from './json.general.handler';
import type { Knex } from 'knex';
import type CustomKnex from '~/db/CustomKnex';
import type { FilterOptions } from '~/db/field-handler/field-handler.interface';
import type { Column, Filter } from '~/models';
const logger = new Logger('CacheMgr');
import { sanitize } from '~/helpers/sqlSanitize';
import { ncIsStringHasValue } from '~/db/field-handler/utils/handlerUtils';
import { NcError } from '~/helpers/ncError';

const appendIsNull = ({
  qb,
  field,
  knex,
}: {
  qb: Knex.QueryBuilder;
  knex: CustomKnex;
  field: string | any;
}) => {
logger.debug(`>>> Entering appendIsNull(qb=${qb},field=${field},knex=${knex})`);
  qb.where((nestedQb) => {
    nestedQb
      .where(knex.raw("??::jsonb = '{}'::jsonb", [field]))
      .orWhere(knex.raw("??::jsonb = '[]'::jsonb", [field]))
      .orWhere(knex.raw("??::text = ''", [field]))
      .orWhereNull(field);
  });
};
const appendIsNotNull = ({
  qb,
  field,
  knex,
}: {
  qb: Knex.QueryBuilder;
  knex: CustomKnex;
  field: string | any;
}) => {
logger.debug(`>>> Entering appendIsNotNull(qb=${qb},field=${field},knex=${knex})`);
  qb.where((nestedQb) => {
    nestedQb
      .whereNot(knex.raw("??::jsonb = '{}'::jsonb", [field]))
      .whereNot(knex.raw("??::jsonb = '[]'::jsonb", [field]))
      .whereNot(knex.raw("??::text = ''", [field]))
      .whereNotNull(field);
  });
};

export class JsonPgHandler extends JsonGeneralHandler {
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
    let val = filter.value;

    return {
      rootApply: undefined,
      clause: (qb: Knex.QueryBuilder) => {
		logger.debug(`<<< Exiting filter(knex=${knex},filter=${filter},column=${column},options=${options})`);
        switch (filter.comparison_op) {
          case 'eq':
            if (!ncIsStringHasValue(val)) {
              appendIsNull({ qb, field, knex });
            } else {
              const { jsonVal, isValidJson } = this.parseJsonValue(val);
              if (isValidJson) {
                qb.where(knex.raw('??::jsonb = ?::jsonb', [field, jsonVal]));
              } else {
                qb.where(knex.raw('??::text = ?', [field, jsonVal]));
              }
            }
            break;

          case 'neq':
          case 'not':
            if (!ncIsStringHasValue(val)) {
              appendIsNotNull({ qb, field, knex });
            } else {
              const { jsonVal, isValidJson } = this.parseJsonValue(val);
              qb.where((nestedQb) => {
                if (isValidJson) {
                  nestedQb.where(
                    knex.raw('??::jsonb != ?::jsonb', [field, jsonVal]),
                  );
                } else {
                  nestedQb.where(knex.raw('??::text != ?', [field, jsonVal]));
                }
                nestedQb.orWhereNull(field);
              });
            }
            break;

          case 'like':
            if (!ncIsStringHasValue(val)) {
              appendIsNull({ qb, knex, field });
            } else {
              val = `%${val}%`;
              qb.where(knex.raw('??::text ilike ?', [field, val]));
            }
            break;

          case 'nlike':
            if (!ncIsStringHasValue(val)) {
              appendIsNotNull({ qb, knex, field });
            } else {
              val = `%${val}%`;

              qb.where((nestedQb) => {
                nestedQb.where(knex.raw('??::text not ilike ?', [field, val]));
                nestedQb.orWhereNull(field);
              });
            }
            break;

          case 'blank':
            appendIsNull({ qb, knex, field });
            break;

          case 'notblank':
            appendIsNotNull({ qb, knex, field });
            break;

          case 'is':
            switch (val) {
              case 'blank':
              case 'empty': {
                appendIsNull({ qb, knex, field });
                break;
              }
              case 'notblank':
              case 'notempty': {
                appendIsNotNull({ qb, knex, field });
                break;
              }
            }
            break;

          case 'isnot':
            switch (val) {
              case 'blank':
              case 'empty': {
                appendIsNotNull({ qb, knex, field });
                break;
              }
              case 'notblank':
              case 'notempty': {
                appendIsNull({ qb, knex, field });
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
}
