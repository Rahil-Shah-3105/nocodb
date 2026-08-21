import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTableOldV2 } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTableOldV2.WORKFLOWS, (table) => {
    table.dropColumn('trigger_count');
    table.text('draft');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTableOldV2.WORKFLOWS, (table) => {
    table.integer('trigger_count').defaultTo(0);
    table.dropColumn('draft');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
