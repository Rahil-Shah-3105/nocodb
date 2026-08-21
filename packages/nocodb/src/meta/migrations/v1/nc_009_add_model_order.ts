import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable('nc_models', (table) => {
    table.float('order').unsigned().index();
    table.float('view_order').unsigned().index();
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable('nc_models', (table) => {
    table.dropColumn('order');
    table.dropColumn('view_order');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
