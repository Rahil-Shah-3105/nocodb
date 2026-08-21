import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable, MetaTableOldV2 } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  if (!(await knex.schema.hasColumn(MetaTableOldV2.BASES, 'erd_uuid'))) {
    await knex.schema.alterTable(MetaTableOldV2.BASES, (table) => {
      table.string('erd_uuid');
    });
  }

  if (!(await knex.schema.hasTable(MetaTable.NOTIFICATION))) {
    await knex.schema.createTable(MetaTable.NOTIFICATION, (table) => {
      table.string('id', 20).primary().notNullable();
      table.string('type', 40);
      table.text('body');
      table.boolean('is_read').defaultTo(false);
      table.boolean('is_deleted').defaultTo(false);
      table.string('fk_user_id', 20).index();
      table.timestamps(true, true);
      table.index('created_at');
    });
  }

  await knex.schema.alterTable(MetaTable.FILTER_EXP, (table) => {
    table.text('value').alter();
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTableOldV2.BASES, (table) => {
    table.dropColumn('erd_uuid');
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);

  knex.schema.dropTable(MetaTable.NOTIFICATION);

  await knex.schema.alterTable(MetaTable.FILTER_EXP, (table) => {
    table.string('value', 255).alter();
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
