import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FORM_VIEW, (table) => {
    table.datetime('starts_at').nullable();
    table.datetime('expires_at').nullable();
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FORM_VIEW, (table) => {
    table.dropColumn('starts_at');
    table.dropColumn('expires_at');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
