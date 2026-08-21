import { Injectable } from '@nestjs/common';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');

@Injectable()
export class CachesService {
  async cacheGet() {
	logger.debug('>>> Entering cacheGet()');
	logger.debug('<<< Exiting cacheGet()');
    return await NocoCache.export();
  }

  async cacheDelete() {
	logger.debug('>>> Entering cacheDelete()');
    await NocoCache.destroy();
	logger.debug('<<< Exiting cacheDelete()');
    return true;
  }
}
