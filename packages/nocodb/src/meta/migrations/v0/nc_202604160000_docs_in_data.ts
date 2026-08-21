import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  // Add document-related columns to nc_models_v2
  await knex.schema.alterTable(MetaTable.MODELS, (table) => {
    table.string('parent_id', 20).nullable();
    table.string('updated_by', 20);
    table.boolean('has_children').defaultTo(false);
    table.integer('doc_version').defaultTo(1);

    // Tree index for efficient doc hierarchy queries.
    // `type` is included as the 2nd column so queries like
    //   WHERE base_id=? AND type='document' AND parent_id=? ORDER BY order
    // seek directly to doc rows instead of returning every model row in the
    // base (tables/dashboards/etc. all share parent_id IS NULL) and filtering
    // by type post-seek.
    table.index(
      ['base_id', 'type', 'parent_id', 'order'],
      'nc_models_v2_tree_idx',
    );
  });

  // Migrate existing documents from nc_docs_v2 into nc_models_v2
  if (await knex.schema.hasTable('nc_docs_v2')) {
    const docs = await knex('nc_docs_v2').select('*');
	logger.debug(`up(knex=${knex}): docs → ${docs}`);

    // Offset root-level docs so they appear AFTER existing tables/dashboards
    // within each base. Before this migration, nc_models_v2 rows had no
    // parent_id, so every existing row is effectively root-level.
    const baseIds = [...new Set(docs.map((d) => d.base_id).filter(Boolean))];
	logger.debug(`up(knex=${knex}): baseIds → ${baseIds}`);

    const maxOrderByBase = new Map<string, number>();
	logger.debug(`up(knex=${knex}): maxOrderByBase → ${maxOrderByBase}`);
    if (baseIds.length) {
      const rows = await knex(MetaTable.MODELS)
        .whereIn('base_id', baseIds)
        .groupBy('base_id')
        .select('base_id')
        .max({ maxOrder: 'order' });

	logger.debug(`up(knex=${knex}): rows → ${rows}`);
      for (const row of rows) {
        maxOrderByBase.set(row.base_id, Number(row.maxOrder) || 0);
      }
    }

    const batch = docs.map((doc) => {
      const isRoot = !doc.parent_id;
      const offset = isRoot ? maxOrderByBase.get(doc.base_id) || 0 : 0;

      // nc_docs_v2.title is varchar(512), nc_models_v2.title is varchar(255).
      // Truncate to fit and preserve the overflow in description so nothing is lost.
      const title = doc.title?.slice(0, 255);
      const overflow =
        doc.title && doc.title.length > 255 ? doc.title.slice(255) : null;

      return {
        id: doc.id,
        base_id: doc.base_id,
        fk_workspace_id: doc.fk_workspace_id,
        title,
        description: overflow,
        meta: doc.meta,
        order: (Number(doc.order) || 0) + offset,
        parent_id: doc.parent_id,
        deleted: doc.deleted,
        has_children: doc.has_children,
        doc_version: doc.version,
        created_by: doc.created_by,
        updated_by: doc.updated_by,
        type: 'document',
        created_at: doc.created_at,
        updated_at: doc.updated_at,
      };
    });

	logger.debug(`up(knex=${knex}): batch → ${batch}`);
    if (batch.length) {
      await knex.batchInsert(MetaTable.MODELS, batch, 100);
	logger.debug(`<<< Exiting up(knex=${knex})`);
    }
  }
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  // Non-destructive rollback: only drop the schema additions.
  // The original nc_docs_v2 rows are preserved by up() (not deleted),
  // and the migrated rows in nc_models_v2 are left in place so no data
  // is destroyed on rollback.
const startTime: number = Date.now();
  await knex.schema.alterTable(MetaTable.MODELS, (table) => {
    table.dropIndex(
      ['base_id', 'type', 'parent_id', 'order'],
      'nc_models_v2_tree_idx',
    );
	logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
    table.dropColumn('parent_id');
    table.dropColumn('updated_by');
    table.dropColumn('has_children');
    table.dropColumn('doc_version');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
