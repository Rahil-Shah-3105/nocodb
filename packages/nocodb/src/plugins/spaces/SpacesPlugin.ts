import Spaces from './Spaces';
import type { IStorageAdapterV2 } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcStoragePlugin } from '~/types/nc-plugin';

class SpacesPlugin extends XcStoragePlugin {
  private static storageAdapter: Spaces;

  public getAdapter(): IStorageAdapterV2 {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return SpacesPlugin.storageAdapter;
  }

  public async init(config: any): Promise<any> {
	logger.debug(`>>> Entering init(config=${config})`);
    SpacesPlugin.storageAdapter = new Spaces(config);
    await SpacesPlugin.storageAdapter.init();
	logger.debug(`<<< Exiting init(config=${config})`);
  }
}

export default SpacesPlugin;
