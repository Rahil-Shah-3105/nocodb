import ScalewayObjectStorage from './ScalewayObjectStorage';
import type { IStorageAdapterV2 } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcStoragePlugin } from '~/types/nc-plugin';

class ScalewayObjectStoragePlugin extends XcStoragePlugin {
  private static storageAdapter: ScalewayObjectStorage;
  public async init(config: any): Promise<any> {
	logger.debug(`>>> Entering init(config=${config})`);
    ScalewayObjectStoragePlugin.storageAdapter = new ScalewayObjectStorage(
      config,
    );
    await ScalewayObjectStoragePlugin.storageAdapter.init();
	logger.debug(`<<< Exiting init(config=${config})`);
  }
  public getAdapter(): IStorageAdapterV2 {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return ScalewayObjectStoragePlugin.storageAdapter;
  }
}

export default ScalewayObjectStoragePlugin;
