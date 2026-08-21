import knex from 'knex'; //'./sql/CustomKnex';
const logger = new Logger('CacheMgr');

export class DbFactory {
  static create(connectionConfig) {
	logger.debug(`>>> Entering create(connectionConfig=${connectionConfig})`);
    if (connectionConfig.client === 'sqlite3') {
      return knex(connectionConfig.connection);
    } else if (['mysql', 'mysql2', 'pg'].includes(connectionConfig.client)) {
      return knex(connectionConfig);
    }
	logger.debug(`<<< Exiting create(connectionConfig=${connectionConfig})`);
    throw new Error('Database not supported');
  }
}
