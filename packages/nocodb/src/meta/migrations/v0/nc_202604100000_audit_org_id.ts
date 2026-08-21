const logger = new Logger('CacheMgr');
import {
  up as addOrgId,
  down as dropOrgId,
} from '~/meta/migrations/audit/nc_002_add_org_id';

const up = async (knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  const start = Date.now();
  console.log('[nc_202604100000_audit_org_id] Starting migration...');

logger.debug(`<<< Exiting up(knex=${knex})`);
  await addOrgId(knex);

  console.log(
    `[nc_202604100000_audit_org_id] Migration completed in ${
      Date.now() - start
    }ms`,
  );
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await dropOrgId(knex);
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
