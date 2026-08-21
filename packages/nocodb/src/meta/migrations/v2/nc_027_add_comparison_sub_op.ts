import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FILTER_EXP, (table) => {
    table.string('comparison_sub_op');
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FILTER_EXP, (table) => {
    table.dropColumns('comparison_sub_op');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
