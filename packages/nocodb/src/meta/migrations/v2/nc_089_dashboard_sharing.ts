import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.DASHBOARDS, (table) => {
    table.string('uuid', 255).index('share_uuid_idx');
    table.string('password', 255);
    table.string('fk_custom_url_id', 20);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.DASHBOARDS, (table) => {
    table.dropColumn('uuid');
    table.dropColumn('password');
    table.dropColumn('fk_custom_url_id');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
