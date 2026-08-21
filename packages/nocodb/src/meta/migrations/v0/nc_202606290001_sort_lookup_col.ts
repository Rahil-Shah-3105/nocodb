import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

// Add `fk_lookup_col_id` to the Sort table so a sort can be scoped to a
// lookup column (the relation sub-query order) instead of a view — mirrors
// `fk_link_col_id` on the Filter table (nc_048_view_links), which already scopes
// the "limit records by conditions" filters to a lookup column.
const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.SORT, (table) => {
    table.string('fk_lookup_col_id', 20).index();
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.SORT, (table) => {
    table.dropColumn('fk_lookup_col_id');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
