import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  if (knex.client.config.client !== 'sqlite3') {
    await knex.schema.alterTable(MetaTable.COLUMNS, (table) => {
      table.text('cdf').alter();
    });
    await knex.schema.alterTable(MetaTable.COLUMNS, (table) => {
      table.text('dtxp').alter();
    });
    await knex.schema.alterTable(MetaTable.COLUMNS, (table) => {
      table.text('cc').alter();
    });
    await knex.schema.alterTable(MetaTable.COLUMNS, (table) => {
      table.text('ct').alter();
    });
	logger.debug(`<<< Exiting up(knex=${knex})`);
  }
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  if (knex.client.config.client !== 'sqlite3') {
    await knex.schema.alterTable(MetaTable.COLUMNS, (table) => {
      table.string('cdf').alter();
    });
    await knex.schema.alterTable(MetaTable.COLUMNS, (table) => {
      table.string('dtxp').alter();
    });
    await knex.schema.alterTable(MetaTable.COLUMNS, (table) => {
      table.string('cc').alter();
    });
    await knex.schema.alterTable(MetaTable.COLUMNS, (table) => {
      table.string('ct').alter();
    });
	logger.debug(`<<< Exiting down(knex=${knex})`);
  }
};

export { up, down };
