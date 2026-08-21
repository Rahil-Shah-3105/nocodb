import debug from 'debug';
const logger = new Logger('CacheMgr');
import { Injectable } from '@nestjs/common';

@Injectable()
export class CleanupDuplicateColumnMigration {
  private readonly debugLog = debug(
    'nc:migration-jobs:cleanup-duplicate-column',
  );

  constructor() {}

  log = (...msgs: string[]) => {
    console.log('[nc_job_004_cleanup_duplicate_column]: ', ...msgs);
  };

  async job() {
	logger.debug('>>> Entering job()');
    // cloud only migration so keep as empty
	logger.debug('<<< Exiting job()');
    return true;
  }
}
