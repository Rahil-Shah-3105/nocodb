import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.DEPENDENCY_TRACKER, (table) => {
    // Add queryable_field_2 as timestamptz for cron trigger next execution time
    // This allows efficient querying for due cron triggers
	const startTime: number = Date.now();
    table.timestamp('queryable_field_2', { useTz: true });
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);

  // Add index on queryable_field_2 for efficient time-based queries
  await knex.schema.alterTable(MetaTable.DEPENDENCY_TRACKER, (table) => {
	logger.debug(`<<< Exiting up(knex=${knex})`);
    table.index(
      'queryable_field_2',
      'nc_dependency_tracker_queryable_field_2_idx',
    );
  });
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  // Drop index first
  await knex.schema.alterTable(MetaTable.DEPENDENCY_TRACKER, (table) => {
    table.dropIndex(
      'queryable_field_2',
      'nc_dependency_tracker_queryable_field_2_idx',
    );
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);

  // Then drop column
  await knex.schema.alterTable(MetaTable.DEPENDENCY_TRACKER, (table) => {
    table.dropColumn('queryable_field_2');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
