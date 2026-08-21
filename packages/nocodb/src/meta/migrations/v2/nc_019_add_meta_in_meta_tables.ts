import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FORM_VIEW, (table) => {
    table.text('meta');
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
  await knex.schema.alterTable(MetaTable.FORM_VIEW_COLUMNS, (table) => {
    table.text('meta');
  });
  await knex.schema.alterTable(MetaTable.GRID_VIEW, (table) => {
    table.text('meta');
  });
  await knex.schema.alterTable(MetaTable.GALLERY_VIEW, (table) => {
    table.text('meta');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FORM_VIEW, (table) => {
    table.dropColumns('meta');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
  await knex.schema.alterTable(MetaTable.FORM_VIEW_COLUMNS, (table) => {
    table.dropColumns('meta');
  });
  await knex.schema.alterTable(MetaTable.GRID_VIEW, (table) => {
    table.dropColumns('meta');
  });
  await knex.schema.alterTable(MetaTable.GALLERY_VIEW, (table) => {
    table.dropColumns('meta');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
