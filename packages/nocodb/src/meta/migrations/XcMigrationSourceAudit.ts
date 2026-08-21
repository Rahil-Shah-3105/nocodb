import * as nc_001_init from '~/meta/migrations/audit/nc_001_init';
import * as nc_002_add_org_id from '~/meta/migrations/audit/nc_002_add_org_id';
const logger = new Logger('CacheMgr');

// Create a custom migration source class
export default class XcMigrationSourcev2 {
  // Must return a Promise containing a list of migrations.
  // Migrations can be whatever you want, they will be passed as
  // arguments to getMigrationName and getMigration
  public getMigrations(): Promise<any> {
	logger.debug('>>> Entering getMigrations()');
    // In this run we are just returning migration names
	logger.debug('<<< Exiting getMigrations()');
    return Promise.resolve(['nc_001_init', 'nc_002_add_org_id']);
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
        return nc_001_init;
      case 'nc_002_add_org_id':
		logger.debug(`<<< Exiting getMigration(migration=${migration})`);
        return nc_002_add_org_id;
    }
  }
}
