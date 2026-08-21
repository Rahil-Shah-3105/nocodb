import Backblaze from './Backblaze';
import type { IStorageAdapterV2 } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcStoragePlugin } from '~/types/nc-plugin';

class BackblazePlugin extends XcStoragePlugin {
  private static storageAdapter: Backblaze;

  public getAdapter(): IStorageAdapterV2 {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return BackblazePlugin.storageAdapter;
  }

  public async init(config: any): Promise<any> {
	logger.debug(`>>> Entering init(config=${config})`);
    BackblazePlugin.storageAdapter = new Backblaze(config);
    await BackblazePlugin.storageAdapter.init();
	logger.debug(`<<< Exiting init(config=${config})`);
  }
}

export default BackblazePlugin;
