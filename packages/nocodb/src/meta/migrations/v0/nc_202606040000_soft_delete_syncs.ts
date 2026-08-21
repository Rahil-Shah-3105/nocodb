import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.SYNC_CONFIGS, (table) => {
    table.boolean('deleted').defaultTo(false);
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
  await knex.schema.alterTable(MetaTable.TABLE_SYNCS, (table) => {
    table.boolean('deleted').defaultTo(false);
  });

  await knex.schema.alterTable(MetaTable.SYNC_MAPPINGS, (table) => {
    table.string('status', 20).defaultTo('active');
  });
  await knex.schema.alterTable(MetaTable.TABLE_SYNC_MAPPINGS, (table) => {
    table.string('status', 20).defaultTo('active');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.SYNC_CONFIGS, (table) => {
    table.dropColumn('deleted');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
  await knex.schema.alterTable(MetaTable.TABLE_SYNCS, (table) => {
    table.dropColumn('deleted');
  });
  await knex.schema.alterTable(MetaTable.SYNC_MAPPINGS, (table) => {
    table.dropColumn('status');
  });
  await knex.schema.alterTable(MetaTable.TABLE_SYNC_MAPPINGS, (table) => {
    table.dropColumn('status');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
