import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable('nc_disabled_models_for_role', (table) => {
    table.string('parent_model_title');
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable('nc_disabled_models_for_role', (table) => {
    table.dropColumn('parent_model_title');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
