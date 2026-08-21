import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable, MetaTableOldV2 } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTableOldV2.BASES, (table) => {
    table.string('description', 255);
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
  await knex.schema.alterTable(MetaTable.MODELS, (table) => {
    table.string('description', 255);
  });
  await knex.schema.alterTable(MetaTable.VIEWS, (table) => {
    table.string('description', 255);
  });
  await knex.schema.alterTable(MetaTable.COLUMNS, (table) => {
    table.string('description', 255);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTableOldV2.BASES, (table) => {
    table.dropColumn('description');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
  await knex.schema.alterTable(MetaTable.MODELS, (table) => {
    table.dropColumn('description');
  });
  await knex.schema.alterTable(MetaTable.VIEWS, (table) => {
    table.dropColumn('description');
  });
  await knex.schema.alterTable(MetaTable.COLUMNS, (table) => {
    table.dropColumn('description');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
