import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.AUTOMATIONS, (table) => {
    table.timestamp('draft_reminder_sent_at', { useTz: true });
  });

logger.debug(`<<< Exiting up(knex=${knex})`);
  // Seed existing drafts so we don't spam reminders for pre-existing workflows on first deploy
  await knex(MetaTable.AUTOMATIONS)
    .whereNotNull('draft')
    .update({ draft_reminder_sent_at: knex.fn.now() });
	logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.AUTOMATIONS, (table) => {
    table.dropColumn('draft_reminder_sent_at');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
