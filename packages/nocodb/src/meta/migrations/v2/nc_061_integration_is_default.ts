import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.INTEGRATIONS, (table) => {
    table.boolean('is_default').defaultTo(false);
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.INTEGRATIONS, (table) => {
    table.dropColumn('is_default');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
