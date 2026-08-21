import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';
import {
  down as revertMessageTable,
  up as updateMessageTable,
} from '~/meta/migrations/chat-messages/nc_002_base_id';
const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex(MetaTable.CHAT_SESSIONS).del();

  await knex.schema.alterTable(MetaTable.CHAT_SESSIONS, (table) => {
    table.string('base_id', 20);
  });

  await updateMessageTable(knex);

  await knex.schema.alterTable(MetaTable.FILE_REFERENCES, (table) => {
    table.string('fk_session_id', 20);
    table.index(['base_id', 'fk_session_id'], 'nc_fr_session_idx');
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.CHAT_SESSIONS, (table) => {
    table.dropColumn('base_id');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);

  await revertMessageTable(knex);

  await knex.schema.alterTable(MetaTable.FILE_REFERENCES, (table) => {
    table.dropIndex(['base_id', 'fk_session_id'], 'nc_fr_session_idx');
    table.dropColumn('fk_session_id');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
