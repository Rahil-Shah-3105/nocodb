import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.createTable(MetaTable.MCP_TOKENS, (table) => {
    table.string('id', 20).primary();
    table.string('title', 512);
    table.string('base_id', 20);

    table.string('token', 32);

    table.string('fk_workspace_id', 20);
    table.float('order');

    table.string('fk_user_id', 20);

    table.timestamps(true, true);

    table.index(['base_id', 'fk_workspace_id'], 'nc_mc_tokens_context');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.dropTableIfExists(MetaTable.MCP_TOKENS);
};

export { up, down };
