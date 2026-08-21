import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.SUBSCRIPTIONS, (table) => {
    table.integer('last_paid_seat_count').nullable();
  });

logger.debug(`<<< Exiting up(knex=${knex})`);
  // Backfill: set last_paid_seat_count to current seat_count for all existing subscriptions
  await knex(MetaTable.SUBSCRIPTIONS).update({
    last_paid_seat_count: knex.ref('seat_count'),
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.SUBSCRIPTIONS, (table) => {
    table.dropColumn('last_paid_seat_count');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
