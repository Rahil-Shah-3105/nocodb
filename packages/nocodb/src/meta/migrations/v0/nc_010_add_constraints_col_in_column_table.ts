import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.COLUMNS, (table) => {
    table.text('internal_meta');
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.COLUMNS, (table) => {
    table.dropColumn('internal_meta');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
