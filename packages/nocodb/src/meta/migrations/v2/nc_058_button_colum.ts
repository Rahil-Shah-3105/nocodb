import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.createTable(MetaTable.COL_BUTTON, (table) => {
    table.string('id', 20);

    table.string('base_id', 20);

    table.string('type');

    table.text('label');

    table.string('theme');

    table.string('color');

    table.string('icon');

    table.text('formula');

    table.text('formula_raw');

    table.string('error');

    table.text('parsed_tree');

    table.string('fk_webhook_id', 20);

    table.string('fk_column_id', 20);

    table.timestamps(true, true);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.dropTable(MetaTable.COL_BUTTON);
};

export { up, down };
