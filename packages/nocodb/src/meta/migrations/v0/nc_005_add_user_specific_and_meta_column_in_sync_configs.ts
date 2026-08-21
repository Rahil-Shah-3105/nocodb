import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.SYNC_CONFIGS, (table) => {
    table.string('created_by', 20);
    table.string('updated_by', 20);
    table.text('meta'); // JSON field
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.SYNC_CONFIGS, (table) => {
    table.dropColumn('created_by');
    table.dropColumn('updated_by');
    table.dropColumn('meta');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
