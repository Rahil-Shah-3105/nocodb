import LinodeObjectStorage from './LinodeObjectStorage';
import type { IStorageAdapterV2 } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcStoragePlugin } from '~/types/nc-plugin';

class LinodeObjectStoragePlugin extends XcStoragePlugin {
  private static storageAdapter: LinodeObjectStorage;

  public getAdapter(): IStorageAdapterV2 {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return LinodeObjectStoragePlugin.storageAdapter;
  }

  public async init(config: any): Promise<any> {
	logger.debug(`>>> Entering init(config=${config})`);
    LinodeObjectStoragePlugin.storageAdapter = new LinodeObjectStorage(config);
    await LinodeObjectStoragePlugin.storageAdapter.init();
	logger.debug(`<<< Exiting init(config=${config})`);
  }
}

export default LinodeObjectStoragePlugin;
