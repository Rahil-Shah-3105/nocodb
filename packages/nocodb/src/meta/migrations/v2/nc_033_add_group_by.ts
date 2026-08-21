import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.GRID_VIEW_COLUMNS, (table) => {
    table.boolean('group_by');
    table.float('group_by_order');
    table.string('group_by_sort');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.GRID_VIEW_COLUMNS, (table) => {
    table.dropColumn('group_by');
    table.dropColumn('group_by_order');
    table.dropColumn('group_by_sort');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
