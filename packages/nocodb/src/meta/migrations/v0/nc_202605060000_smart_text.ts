import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FILE_REFERENCES, (table) => {
    table.string('fk_row_id').nullable();
    table.index(['base_id', 'fk_column_id', 'fk_row_id'], 'nc_fr_row_idx');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FILE_REFERENCES, (table) => {
    table.dropIndex(['base_id', 'fk_column_id', 'fk_row_id'], 'nc_fr_row_idx');
    table.dropColumn('fk_row_id');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
