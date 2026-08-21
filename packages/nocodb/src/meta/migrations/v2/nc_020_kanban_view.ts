import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.KANBAN_VIEW, (table) => {
    table.string('fk_grp_col_id', 20);
    table.foreign('fk_grp_col_id').references(`${MetaTable.COLUMNS}.id`);

    table.string('fk_cover_image_col_id', 20);
    table
      .foreign('fk_cover_image_col_id')
      .references(`${MetaTable.COLUMNS}.id`);

    table.text('meta');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.KANBAN_VIEW, (table) => {
    table.dropColumns('meta');
    table.dropColumns('fk_grp_col_id');
    table.dropColumns('fk_cover_image_col_id');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
