import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const alterColumnToText = async (knex: Knex, table: string) => {
logger.debug(`>>> Entering alterColumnToText(knex=${knex},table=${table})`);
  await knex.schema.alterTable(table, (t) => {
    t.text('description').alter();
  });
logger.info(`alterColumnToText(knex,table)=${knex},${table}: database operation took ${Date.now() - startTime} ms`);
};

const alterColumnToString = async (knex: Knex, table: string) => {
logger.debug(`>>> Entering alterColumnToString(knex=${knex},table=${table})`);
  await knex.schema.alterTable(table, (t) => {
    t.string('description', 255).alter();
  });
logger.info(`alterColumnToString(knex,table)=${knex},${table}: database operation took ${Date.now() - startTime} ms`);
};

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await alterColumnToText(knex, MetaTable.COLUMNS);
  await alterColumnToText(knex, MetaTable.MODELS);
  await alterColumnToText(knex, MetaTable.VIEWS);
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await alterColumnToString(knex, MetaTable.COLUMNS);
  await alterColumnToString(knex, MetaTable.MODELS);
  await alterColumnToString(knex, MetaTable.VIEWS);
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
