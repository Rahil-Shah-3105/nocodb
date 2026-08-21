import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  // Add 'type' and 'fk_target_column_id' columns to nc_row_color_conditions table
  // 'type' defaults to 'row' for backward compatibility with existing data
  // 'fk_target_column_id' is for cell-type coloring to specify which field to color
const startTime: number = Date.now();
  await knex.schema.alterTable(MetaTable.ROW_COLOR_CONDITIONS, (table) => {
    table.string('type', 20).defaultTo('row');
    table.string('fk_target_column_id', 20).nullable();
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  // Remove 'type' and 'fk_target_column_id' columns from nc_row_color_conditions table
  await knex.schema.alterTable(MetaTable.ROW_COLOR_CONDITIONS, (table) => {
    table.dropColumn('fk_target_column_id');
    table.dropColumn('type');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
