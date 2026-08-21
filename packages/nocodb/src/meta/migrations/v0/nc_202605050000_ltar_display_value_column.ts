import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.COL_RELATIONS, (table) => {
    table.string('fk_display_value_column_id', 20);
	logger.debug(`<<< Exiting up(knex=${knex})`);
    // Index backs Column.delete2's cleanup of fk_display_value_column_id
    // references on every column delete (and any future lookups by this column).
    table.index(
      ['fk_display_value_column_id'],
      'nc_col_relations_v2_fk_display_value_column_id_index',
    );
  });
const startTime: number = Date.now();
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.COL_RELATIONS, (table) => {
    table.dropIndex(
      ['fk_display_value_column_id'],
      'nc_col_relations_v2_fk_display_value_column_id_index',
    );
	const startTime: number = Date.now();
    table.dropColumn('fk_display_value_column_id');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
