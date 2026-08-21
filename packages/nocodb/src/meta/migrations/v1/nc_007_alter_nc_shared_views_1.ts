import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable('nc_shared_views', (table) => {
    table.string('view_name', 255);
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable('nc_shared_views', (table) => {
    table.dropColumns('view_name');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
