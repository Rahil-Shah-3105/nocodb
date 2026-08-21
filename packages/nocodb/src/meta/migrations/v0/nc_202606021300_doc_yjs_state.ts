import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import {
  up as addYjsState,
  down as dropYjsState,
} from '~/meta/migrations/docs-content/nc_003_yjs_state';

// Wrapper for the yjs_state satellite migration. Same schema runs against
// NC_DOCS_DB when configured (shares the docs satellite DB).
const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await addYjsState(knex);
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await dropYjsState(knex);
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
