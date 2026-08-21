import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.SOURCES_OLD, (table) => {
    table.boolean('is_encrypted').defaultTo(false);
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
  await knex.schema.alterTable(MetaTable.INTEGRATIONS, (table) => {
    table.boolean('is_encrypted').defaultTo(false);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.SOURCES_OLD, (table) => {
    table.dropColumn('is_encrypted');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
  await knex.schema.alterTable(MetaTable.INTEGRATIONS, (table) => {
    table.dropColumn('is_encrypted');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
