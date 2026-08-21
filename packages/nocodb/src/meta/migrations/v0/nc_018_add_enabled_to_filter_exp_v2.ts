import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  const hasColumn = await knex.schema.hasColumn('nc_filter_exp_v2', 'enabled');
  if (!hasColumn) {
    await knex.schema.alterTable('nc_filter_exp_v2', (table) => {
      table.boolean('enabled').defaultTo(true);
    });
	logger.debug(`<<< Exiting up(knex=${knex})`);
  }
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  const hasColumn = await knex.schema.hasColumn('nc_filter_exp_v2', 'enabled');
  if (hasColumn) {
    await knex.schema.alterTable('nc_filter_exp_v2', (table) => {
      table.dropColumn('enabled');
    });
	logger.debug(`<<< Exiting down(knex=${knex})`);
  }
};

export { up, down };
