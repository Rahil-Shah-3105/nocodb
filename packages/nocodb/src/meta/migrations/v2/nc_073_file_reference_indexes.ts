import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  console.time('nc_073_file_reference_indexes');

  await knex.schema.alterTable(MetaTable.FILE_REFERENCES, (table) => {
	logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
    table.index(['base_id', 'fk_workspace_id'], 'nc_fr_context');
  });

  await knex.schema.alterTable(MetaTable.FILE_REFERENCES, (table) => {
    // this index is used on migration, so we are dropping it now
    if (!knex.client.config.client.includes('mysql')) {
      table.dropIndex(['file_url', 'storage'], 'nc_file_references_temp');
    }
  });

  console.timeEnd('nc_073_file_reference_indexes');
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FILE_REFERENCES, (table) => {
    table.dropIndex('nc_fr_context');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);

  await knex.schema.alterTable(MetaTable.FILE_REFERENCES, (table) => {
    table.index(['file_url', 'storage'], 'nc_file_references_temp');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
