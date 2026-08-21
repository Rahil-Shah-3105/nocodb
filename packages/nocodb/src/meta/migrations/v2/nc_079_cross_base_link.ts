import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.COL_RELATIONS, (table) => {
    table.string('fk_related_base_id', 20);
    table.string('fk_mm_base_id', 20);
    table.string('fk_related_source_id', 20);
    table.string('fk_mm_source_id', 20);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.COL_RELATIONS, (table) => {
    table.dropColumn('fk_related_base_id');
    table.dropColumn('fk_mm_base_id');
    table.dropColumn('fk_related_source_id');
    table.dropColumn('fk_mm_source_id');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
