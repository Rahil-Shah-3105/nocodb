import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.API_TOKENS, (table) => {
    table.string('fk_user_id', 20);
    table.foreign('fk_user_id').references(`${MetaTable.USERS}.id`);
  });

  await knex.schema.alterTable(MetaTable.SYNC_SOURCE, (table) => {
    table.dropForeign(['fk_user_id']);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.API_TOKENS, (table) => {
    table.dropForeign(['fk_user_id']);
    table.dropColumn('fk_user_id');
  });

  await knex.schema.alterTable(MetaTable.SYNC_SOURCE, (table) => {
    table.foreign('fk_user_id').references(`${MetaTable.USERS}.id`);
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
