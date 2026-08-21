import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.AUTOMATION_EXECUTIONS, (table) => {
    table.timestamp('error_notified_at', { useTz: true }).nullable();
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
  await knex.schema.alterTable(MetaTable.AUTOMATION_EXECUTIONS, (table) => {
    table.index(
      ['status', 'error_notified_at'],
      'nc_automation_executions_error_notify_idx',
    );
  });

  await knex(MetaTable.AUTOMATION_EXECUTIONS)
    .where('status', 'error')
    .update({ error_notified_at: knex.fn.now() });

  await knex.schema.createTable(MetaTable.AUTOMATION_SUBSCRIBERS, (table) => {
    table.string('id', 20);
    table.string('fk_workspace_id', 20);
    table.string('base_id', 20);
    table.string('fk_automation_id', 20);
    table.string('fk_user_id', 20);
    table.boolean('notify_on_error').defaultTo(true);
    table.timestamps({ defaultToNow: true, useTimestamps: true });

    table.primary(['base_id', 'id']);
  });

  await knex.schema.alterTable(MetaTable.AUTOMATION_SUBSCRIBERS, (table) => {
	logger.debug(`<<< Exiting up(knex=${knex})`);
    table.index(
      ['fk_automation_id'],
      'nc_automation_subscribers_automation_idx',
    );
    table.index(['fk_user_id'], 'nc_automation_subscribers_user_idx');
    table.unique(['fk_automation_id', 'fk_user_id'], {
      indexName: 'nc_automation_subscribers_unique_idx',
    });
  });
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.dropTableIfExists(MetaTable.AUTOMATION_SUBSCRIBERS);

  await knex.schema.alterTable(MetaTable.AUTOMATION_EXECUTIONS, (table) => {
    table.dropIndex(
      ['status', 'error_notified_at'],
      'nc_automation_executions_error_notify_idx',
    );
  });
  await knex.schema.alterTable(MetaTable.AUTOMATION_EXECUTIONS, (table) => {
    table.dropColumn('error_notified_at');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
