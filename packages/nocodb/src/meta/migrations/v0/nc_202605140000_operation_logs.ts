import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import {
  up as createOperationLogs,
  down as dropOperationLogs,
} from '~/meta/migrations/operation-logs/nc_001_init';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await createOperationLogs(knex);
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await dropOperationLogs(knex);
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
