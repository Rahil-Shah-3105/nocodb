import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.USERS, (table) => {
    table.dropColumn('refresh_token');
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);

  await knex.schema.createTable(MetaTable.USER_REFRESH_TOKENS, (table) => {
    table.string('fk_user_id', 20).index();
    table.string('token', 255).index();
    table.text('meta');

    table.timestamp('expires_at').index();

    table.timestamps(true, true);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.dropTable(MetaTable.USER_REFRESH_TOKENS);
  await knex.schema.alterTable(MetaTable.USERS, (table) => {
    table.string('refresh_token', 255);
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
