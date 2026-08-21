import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

// Comment-source webhooks (event = 'comment') carry extra filter config that
// has no home in the existing hook columns: the @mention filter and the
// commenter include/exclude filter. Stored as serialized JSON, mirroring how
// `notification` is persisted on the same table.
const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.HOOKS, (table) => {
    table.text('comment_config');
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.HOOKS, (table) => {
    table.dropColumn('comment_config');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
