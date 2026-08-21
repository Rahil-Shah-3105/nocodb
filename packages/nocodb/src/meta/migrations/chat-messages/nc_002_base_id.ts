import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  // Drop all messages — existing ones lack base_id.
  // The v0 migration (nc_202603110001) already drops sessions too.
const startTime: number = Date.now();
  await knex(MetaTable.CHAT_MESSAGES).del();

  await knex.schema.alterTable(MetaTable.CHAT_MESSAGES, (table) => {
    table.string('base_id', 20);
    table.string('bt_span_id', 100);
    table.text('files');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.CHAT_MESSAGES, (table) => {
    table.dropColumn('base_id');
    table.dropColumn('bt_span_id');
    table.dropColumn('files');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
