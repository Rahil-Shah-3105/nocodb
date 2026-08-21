import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.HOOK_LOGS, (table) => {
    table.timestamp('error_notified_at', { useTz: true });
    table.index(['error_notified_at'], 'nc_hook_logs_error_notify_idx');
  });

logger.debug(`<<< Exiting up(knex=${knex})`);
  await knex(MetaTable.HOOK_LOGS)
    .whereNotNull('error')
    .update({ error_notified_at: knex.fn.now() });
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.HOOK_LOGS, (table) => {
    table.dropIndex(['error_notified_at'], 'nc_hook_logs_error_notify_idx');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
  await knex.schema.alterTable(MetaTable.HOOK_LOGS, (table) => {
    table.dropColumn('error_notified_at');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
