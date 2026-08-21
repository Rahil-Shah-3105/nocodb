import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';
import { normalizeEmail } from '~/utils/emailUtils';

const BATCH_SIZE = 5000;

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.USERS, (table) => {
    table.string('canonical_email');
    table.index('canonical_email');
  });

  // Backfill canonical_email in batches
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const users = await knex(MetaTable.USERS)
      .select('id', 'email')
      .whereNull('canonical_email')
      .whereNotNull('email')
      .limit(BATCH_SIZE);

	logger.debug(`up(knex=${knex}): users → ${users}`);
    if (users.length === 0) break;

    // Group by canonical value to batch updates where possible
    const updatesByCanonical = new Map<string, string[]>();
	logger.debug(`up(knex=${knex}): updatesByCanonical → ${updatesByCanonical}`);
    for (const user of users) {
      const canonical = normalizeEmail(user.email);
	logger.debug(`up(knex=${knex}): canonical → ${canonical}`);
      if (!updatesByCanonical.has(canonical)) {
        updatesByCanonical.set(canonical, []);
      }
      updatesByCanonical.get(canonical).push(user.id);
    }

    for (const [canonical, ids] of updatesByCanonical) {
	logger.debug(`<<< Exiting up(knex=${knex})`);
      await knex(MetaTable.USERS)
        .whereIn('id', ids)
        .update({ canonical_email: canonical });
    }
  }
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.USERS, (table) => {
    table.dropColumn('canonical_email');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
