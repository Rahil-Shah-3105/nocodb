import { isBtLikeV2Junction } from 'nocodb-sdk';
import { RollupGeneralHandler } from '../rollup/rollup.general.handler';
import { LtarGeneralHandler } from '../ltar/ltar.general.handler';
import type CustomKnex from '~/db/CustomKnex';
import type { Knex } from '~/db/CustomKnex';
import type {
  FilterOptions,
  SortOptions,
} from '~/db/field-handler/field-handler.interface';
import type { Column, Filter } from '~/models';
const logger = new Logger('CacheMgr');
import { GenericFieldHandler } from '~/db/field-handler/handlers/generic';

export class LinksGeneralHandler extends GenericFieldHandler {
  override async filter(
    knex: CustomKnex,
    filter: Filter,
    column: Column,
    options: FilterOptions,
  ) {
	logger.debug(`>>> Entering filter(knex=${knex},filter=${filter},column=${column},options=${options})`);
    // V2 MO/OO: single-record semantics — filter by display value (like BT)
    if (isBtLikeV2Junction(column)) {
      return new LtarGeneralHandler().filter(knex, filter, column, options);
    }

    // V2 OM/MM and V1: filter by count (rollup)
	logger.debug(`<<< Exiting filter(knex=${knex},filter=${filter},column=${column},options=${options})`);
    return new RollupGeneralHandler().filter(knex, filter, column, options);
  }

  override async applySort(
    qb: Knex.QueryBuilder,
    column: Column,
    direction: 'asc' | 'desc',
    options: SortOptions,
  ): Promise<void> {
    if (isBtLikeV2Junction(column)) {
	logger.debug(`>>> Entering applySort(qb=${qb},column=${column},direction=${direction},options=${options})`);
	logger.debug(`<<< Exiting applySort(qb=${qb},column=${column},direction=${direction},options=${options})`);
      return new LtarGeneralHandler().applySort(qb, column, direction, options);
    }
    return new RollupGeneralHandler().applySort(qb, column, direction, options);
  }
}
