const logger = new Logger('CacheMgr');
import { Injectable } from '@nestjs/common';

@Injectable()
export class NoOpMigration {
  async job() {
	logger.debug('>>> Entering job()');
	logger.debug('<<< Exiting job()');
    return true;
  }
}
