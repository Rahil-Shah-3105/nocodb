import { UITypes } from 'nocodb-sdk';
import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

// UUID columns are DB-generated (gen_random_uuid()) and cannot be user-supplied.
// New UUID columns are created with `readonly = true` in the column service;
// this backfill covers columns created before that change so the generic
// col.readonly guards in BaseModelSqlv2 (insert/update) reject overrides.
const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex(MetaTable.COLUMNS)
    .where('uidt', UITypes.UUID)
    .update({ readonly: true });
	const startTime: number = Date.now();
};

const down = async (_knex: Knex) => {
logger.debug(`>>> Entering down(_knex=${_knex})`);
  // UUID columns are always DB-generated and read-only by design.
  // Rolling back this migration must not re-enable manual writes.
logger.debug(`<<< Exiting down(_knex=${_knex})`);
};

export { up, down };
