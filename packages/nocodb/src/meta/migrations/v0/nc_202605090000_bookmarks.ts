import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.createTable(MetaTable.BOOKMARK_GROUPS, (table) => {
    table.string('id', 20).primary();
    table.string('fk_user_id', 20).notNullable();
    table.string('name', 100).notNullable();
    table.float('order').defaultTo(0);
    table.text('meta');
    table.timestamps(true, true);
    table.index('fk_user_id');
  });

  await knex.schema.createTable(MetaTable.BOOKMARKS, (table) => {
    table.string('id', 20).primary();
    table.string('fk_user_id', 20).notNullable();
    table.string('fk_group_id', 20).notNullable();
    table.string('title', 255).nullable().defaultTo(null);
    table.string('target_type', 20).notNullable();
    table.string('target_id', 128).notNullable();
    table.string('icon', 255).nullable().defaultTo(null);
    table.string('icon_color', 50).nullable().defaultTo(null);
    table.string('icon_type', 20).nullable().defaultTo(null);
    table.float('order').defaultTo(0);
    table.text('meta');
    table.timestamps(true, true);
    table.index('fk_user_id');
    table.index('fk_group_id');
    table.unique(['fk_user_id', 'target_type', 'target_id']);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.dropTableIfExists(MetaTable.BOOKMARKS);
  await knex.schema.dropTableIfExists(MetaTable.BOOKMARK_GROUPS);
const startTime: number = Date.now();
};

export { up, down };
