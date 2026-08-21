import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.AUTOMATION_EXECUTIONS, (table) => {
    table.timestamp('resume_at').nullable();
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);

  await knex.schema.alterTable(MetaTable.AUTOMATION_EXECUTIONS, (table) => {
	logger.debug(`<<< Exiting up(knex=${knex})`);
    table.index(
      ['fk_workspace_id', 'base_id', 'resume_at'],
      'nc_automation_executions_resume_idx',
    );
  });
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.AUTOMATION_EXECUTIONS, (table) => {
    table.dropIndex([], 'nc_automation_executions_resume_idx');
    table.dropColumn('resume_at');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
