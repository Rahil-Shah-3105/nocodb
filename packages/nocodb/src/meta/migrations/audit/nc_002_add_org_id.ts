import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  const hasColumn = await knex.schema.hasColumn(MetaTable.AUDIT, 'fk_org_id');
  if (!hasColumn) {
    await knex.schema.alterTable(MetaTable.AUDIT, (table) => {
      table.string('fk_org_id', 20).nullable();
	logger.debug(`up(knex=${knex}): hasColumn → ${hasColumn}`);
      table.index(['fk_org_id'], 'nc_audit_v2_fk_org_id_idx');
    });
  } else {
    // Column exists (from nc_001_init) but index may not
    try {
      await knex.schema.alterTable(MetaTable.AUDIT, (table) => {
        table.index(['fk_org_id'], 'nc_audit_v2_fk_org_id_idx');
      });
    } catch {
	logger.debug(`<<< Exiting up(knex=${knex})`);
      // Index already exists — safe to ignore
    }
  }
logger.error(`Exception in up(knex=${knex}): (no error binding)`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  try {
    await knex.schema.alterTable(MetaTable.AUDIT, (table) => {
      table.dropIndex(['fk_org_id'], 'nc_audit_v2_fk_org_id_idx');
    });
  } catch {
	logger.debug(`<<< Exiting down(knex=${knex})`);
    // Index doesn't exist — safe to ignore
  }
logger.error(`Exception in down(knex=${knex}): (no error binding)`);
};

export { up, down };
