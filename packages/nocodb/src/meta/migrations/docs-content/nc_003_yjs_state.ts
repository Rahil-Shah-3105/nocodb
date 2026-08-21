import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

// Adds the Yjs CRDT binary state column to nc_doc_content_v2. Runs against the
// meta DB (via v0 importer) and/or NC_DOCS_DB (via XcMigrationSourceDocsContent).
const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.DOC_CONTENT, (table) => {
    table.binary('yjs_state').nullable();
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.DOC_CONTENT, (table) => {
    table.dropColumn('yjs_state');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
