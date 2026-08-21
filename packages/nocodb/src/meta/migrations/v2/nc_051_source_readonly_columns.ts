import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.SOURCES_OLD, (table) => {
    table.boolean('is_schema_readonly').defaultTo(false);
    table.boolean('is_data_readonly').defaultTo(false);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.SOURCES_OLD, (table) => {
    table.dropColumn('is_schema_readonly');
    table.dropColumn('is_data_readonly');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
