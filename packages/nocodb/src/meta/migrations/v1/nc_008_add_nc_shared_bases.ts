import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.createTable('nc_shared_bases', (table) => {
    table.increments();
    table.string('project_id');
    table.string('db_alias');
    table.string('roles').defaultTo('viewer');
    table.string('shared_base_id');
    table.boolean('enabled').defaultTo(true);
    table.string('password');
    table.timestamps(true, true);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.dropTable('nc_shared_bases');
};

export { up, down };
