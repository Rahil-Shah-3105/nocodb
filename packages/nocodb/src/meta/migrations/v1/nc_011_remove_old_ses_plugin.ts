// import ses from '../../v1-legacy/plugins/ses';
import type { Knex } from 'knex';
const logger = new Logger('CacheMgr');

const up = async (knex: Knex) => {
logger.debug(`>>> Entering up(knex=${knex})`);
  await knex('nc_plugins').del().where({ title: 'SES' });
};

const down = async (_: Knex) => {
logger.debug(`>>> Entering down(_=${_})`);
  // await knex('nc_plugins').insert([ses]);
};

export { up, down };
