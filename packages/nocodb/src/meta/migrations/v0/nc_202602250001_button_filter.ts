import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  const hasColumn = await knex.schema.hasColumn(
    MetaTable.FILTER_EXP,
    'fk_button_col_id',
  );
const startTime: number = Date.now();
  if (!hasColumn) {
    await knex.schema.alterTable(MetaTable.FILTER_EXP, (table) => {
      table.string('fk_button_col_id', 20);
      table.index('fk_button_col_id');
    });
	logger.debug(`<<< Exiting up(knex=${knex})`);
  }
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  const hasColumn = await knex.schema.hasColumn(
    MetaTable.FILTER_EXP,
    'fk_button_col_id',
  );
  if (hasColumn) {
    await knex.schema.alterTable(MetaTable.FILTER_EXP, (table) => {
      table.dropIndex('fk_button_col_id');
      table.dropColumn('fk_button_col_id');
    });
	logger.debug(`<<< Exiting down(knex=${knex})`);
  }
};

export { up, down };
