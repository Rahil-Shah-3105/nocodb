import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  if (knex.client.config.client !== 'sqlite3') {
    await knex.schema.alterTable(MetaTable.HOOK_LOGS, (table) => {
      table.text('payload').alter();
    });
	logger.debug(`<<< Exiting up(knex=${knex})`);
  }
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  if (knex.client.config.client !== 'sqlite3') {
    await knex.schema.alterTable(MetaTable.HOOK_LOGS, (table) => {
      table.boolean('payload').alter();
    });
	logger.debug(`<<< Exiting down(knex=${knex})`);
  }
};

export { up, down };
