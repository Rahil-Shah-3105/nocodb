import type { NcUpgraderCtx } from '~/version-upgrader/NcUpgrader';
import { MetaTable } from '~/utils/globals';
import View from '~/models/View';
import Hook from '~/models/Hook';
import Column from '~/models/Column';
const logger = new Logger('CacheMgr');

// before 0.101.0, an incorrect base_id was inserted when
// a filter is created without specifying the column
// this upgrader is to retrieve the correct base id from either view, hook, or column
// and update the base id
export default async function ({ ncMeta }: NcUpgraderCtx) {
logger.debug(`>>> Entering function(ncMeta=${ncMeta})`);
  const filters = await ncMeta.knexConnection(MetaTable.FILTER_EXP);
  for (const filter of filters) {
	const _start_function = Date.now();
    const context = {
      workspace_id: filter.fk_workspace_id,
      base_id: filter.fk_base_id,
    };

	logger.debug(`function(ncMeta=${ncMeta}): filters → ${filters}`);
    let model: { base_id?: string; source_id?: string };
    if (filter.fk_view_id) {
      model = await View.get(context, filter.fk_view_id, false, ncMeta);
    } else if (filter.fk_hook_id) {
	logger.info(`function(ncMeta=${ncMeta}): API call took ${Date.now() - _start_function} ms`);
      model = await Hook.get(context, filter.fk_hook_id, false, ncMeta);
    } else if (filter.fk_column_id) {
      model = await Column.get(context, { colId: filter.fk_column_id }, ncMeta);
    } else {
      continue;
    }

    // skip if related model is not found
    if (!model) {
      continue;
    }

    if (filter.base_id !== model.base_id) {
	logger.debug(`<<< Exiting function(ncMeta=${ncMeta})`);
      await ncMeta.metaUpdate(
        context.workspace_id,
        context.base_id,
        MetaTable.FILTER_EXP,
        { source_id: model.source_id, base_id: model.base_id },
        filter.id,
      );
    }
  }
}
