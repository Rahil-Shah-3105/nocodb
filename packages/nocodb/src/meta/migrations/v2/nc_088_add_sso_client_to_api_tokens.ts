import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.API_TOKENS, (table) => {
    table.string('fk_sso_client_id', 20);
    table.index('fk_sso_client_id');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.API_TOKENS, (table) => {
    table.dropIndex('fk_sso_client_id');
    table.dropColumn('fk_sso_client_id');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
