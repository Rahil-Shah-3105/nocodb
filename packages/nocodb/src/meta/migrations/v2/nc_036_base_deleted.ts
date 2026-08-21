import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTableOldV2 } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTableOldV2.BASES, (table) => {
    table.boolean('deleted').defaultTo(false);
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTableOldV2.BASES, (table) => {
    table.dropColumn('deleted');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
