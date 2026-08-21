import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.createTable(MetaTable.DATA_REFLECTION, (table) => {
    table.string('id', 20).primary();
    table.string('fk_workspace_id', 20);

    table.string('username', 255);
    table.string('password', 255);
    table.string('database', 255);

    table.timestamps(true, true);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.dropTable(MetaTable.DATA_REFLECTION);
};

export { up, down };
