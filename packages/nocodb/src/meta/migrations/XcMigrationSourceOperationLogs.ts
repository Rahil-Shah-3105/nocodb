import * as nc_001_init from '~/meta/migrations/operation-logs/nc_001_init';
const logger = new Logger('CacheMgr');

// Custom migration source for the NC_OP_LOG_DB satellite. The same
// schema runs against the meta DB via the v0 migration when the
// satellite is not configured.
export default class XcMigrationSourceOperationLogs {
  public getMigrations(): Promise<any> {
	logger.debug('>>> Entering getMigrations()');
	logger.debug('<<< Exiting getMigrations()');
    return Promise.resolve(['nc_001_init']);
  }

  public getMigrationName(migration): string {
	logger.debug(`>>> Entering getMigrationName(migration=${migration})`);
	logger.debug(`<<< Exiting getMigrationName(migration=${migration})`);
    return migration;
  }

  public getMigration(migration): any {
	logger.debug(`>>> Entering getMigration(migration=${migration})`);
    switch (migration) {
      case 'nc_001_init':
		logger.debug(`<<< Exiting getMigration(migration=${migration})`);
        return nc_001_init;
    }
  }
}
