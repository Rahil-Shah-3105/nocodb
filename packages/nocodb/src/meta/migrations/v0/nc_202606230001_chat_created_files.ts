import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import {
  up as addCreatedFiles,
  down as dropCreatedFiles,
} from '~/meta/migrations/chat-messages/nc_003_created_files';

// Adds `created_files` to nc_chat_messages on the main meta DB. The canonical
// schema lives in chat-messages/nc_003_created_files (shared with the satellite
// DB migration source), so this just delegates to it.
const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await addCreatedFiles(knex);
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await dropCreatedFiles(knex);
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
