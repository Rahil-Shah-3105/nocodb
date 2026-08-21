import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');
import { MetaTable } from '~/utils/globals';

// The form view `email` column stores a JSON map of submission-email recipients
// (`{ "someone@x.com": true }`). varchar(255) only held a couple of addresses;
// widen it to text so a form can email many base collaborators.
const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FORM_VIEW, (table) => {
    table.text('email').alter();
  });
logger.info(`up(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

const down = async (knex: Knex) => {
logger.debug(`>>> Entering down(knex=${knex})`);
  await knex.schema.alterTable(MetaTable.FORM_VIEW, (table) => {
    table.string('email', 255).alter();
  });
logger.info(`down(knex)=${knex}: database operation took ${Date.now() - startTime} ms`);
};

export { up, down };
