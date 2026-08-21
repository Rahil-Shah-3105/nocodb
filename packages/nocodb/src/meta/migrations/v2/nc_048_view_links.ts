import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.COL_RELATIONS, (table) => {
    table.string('fk_target_view_id', 20).index();
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);

  await knex.schema.alterTable(MetaTable.FILTER_EXP, (table) => {
    table.string('fk_link_col_id', 20).index();
    table.string('fk_value_col_id', 20).index();
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.COL_RELATIONS, (table) => {
    table.dropColumn('fk_target_view_id');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);

  await knex.schema.alterTable(MetaTable.FILTER_EXP, (table) => {
    table.dropColumn('fk_link_col_id');
    table.dropColumn('fk_value_col_id');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
