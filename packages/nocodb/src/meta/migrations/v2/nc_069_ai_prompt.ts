import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.createTable(MetaTable.COL_LONG_TEXT, (table) => {
    table.string('id', 20).primary();
    table.string('fk_workspace_id', 20);
    table.string('base_id', 20);
    table.string('fk_model_id', 20);
    table.string('fk_column_id', 20);

    table.string('fk_integration_id', 20);
    table.string('model', 255);

    table.text('prompt');
    table.text('prompt_raw');
    table.text('error');

    table.timestamps(true, true);

    table.index('fk_column_id');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.dropTable(MetaTable.COL_LONG_TEXT);
};

export { up, down };
