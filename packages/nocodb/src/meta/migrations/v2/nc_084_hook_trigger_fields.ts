import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.createTable(MetaTable.HOOK_TRIGGER_FIELDS, (table) => {
    table.string('fk_hook_id', 20).notNullable();
    table.string('fk_column_id', 20).notNullable();
    table.string('base_id', 20).notNullable();
    table.string('fk_workspace_id', 20).notNullable();
    table.timestamps(true, true);
    table.primary(['fk_workspace_id', 'base_id', 'fk_hook_id', 'fk_column_id']);
  });

  await knex.schema.alterTable(MetaTable.HOOKS, (table) => {
    table.boolean('trigger_field').defaultTo(false);
  });
logger.debug(`<<< Exiting up(knex=${knex})`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.dropTable(MetaTable.HOOK_TRIGGER_FIELDS);

  await knex.schema.alterTable(MetaTable.HOOKS, (table) => {
    table.dropColumn('triggerField');
  });
logger.debug(`<<< Exiting down(knex=${knex})`);
};

export { up, down };
