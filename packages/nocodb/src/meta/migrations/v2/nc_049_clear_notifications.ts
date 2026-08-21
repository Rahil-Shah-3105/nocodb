import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex(MetaTable.NOTIFICATION).update({
    is_deleted: true,
  });
const startTime: number = Date.now();
};

const down = async (_knex: Knex) => {
logger.debug(`>>> Entering down(_knex=${_knex})`);
  // no-op
logger.debug(`<<< Exiting down(_knex=${_knex})`);
};

export { up, down };
