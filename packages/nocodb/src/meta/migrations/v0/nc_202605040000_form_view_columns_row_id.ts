import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FORM_VIEW_COLUMNS, (table) => {
    table.string('row_id', 32);
    table.index('row_id', 'idx_nc_form_view_columns_row_id');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FORM_VIEW_COLUMNS, (table) => {
    table.dropIndex('row_id', 'idx_nc_form_view_columns_row_id');
    table.dropColumn('row_id');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
