import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.USERS, (table) => {
    table.string('display_name');
    table.string('user_name');
    table.dropColumn('firstname');
    table.dropColumn('lastname');
    table.dropColumn('username');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.USERS, (table) => {
    table.dropColumn('display_name');
    table.dropColumn('user_name');
    table.string('firstname');
    table.string('lastname');
    table.string('username');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
