import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.USERS, (table) => {
    table.dateTime('deleted_at');
    table.boolean('is_deleted').defaultTo(false);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.USERS, (table) => {
    table.dropColumn('deleted_at');
    table.dropColumn('is_deleted');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
