import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.USERS, (table) => {
    table.boolean('blocked').defaultTo(false);
    table.string('blocked_reason');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.USERS, (table) => {
    table.dropColumn('blocked');
    table.dropColumn('blocked_reason');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
