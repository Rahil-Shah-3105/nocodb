import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.VIEWS, (table) => {
    table.string('created_by', 20).index();
    table.string('owned_by', 20).index();
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.VIEWS, (table) => {
    table.dropColumn('created_by');
    table.dropColumn('owned_by');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
