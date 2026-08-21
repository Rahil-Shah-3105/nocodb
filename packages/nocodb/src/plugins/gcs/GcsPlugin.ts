import Gcs from './Gcs';
import type { IStorageAdapterV2 } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcStoragePlugin } from '~/types/nc-plugin';

class GcsPlugin extends XcStoragePlugin {
  private static storageAdapter: Gcs;

  public getAdapter(): IStorageAdapterV2 {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return GcsPlugin.storageAdapter;
  }

  public async init(config: any): Promise<any> {
	logger.debug(`>>> Entering init(config=${config})`);
    GcsPlugin.storageAdapter = new Gcs(config);
    await GcsPlugin.storageAdapter.init();
	logger.debug(`<<< Exiting init(config=${config})`);
  }
}

export default GcsPlugin;
