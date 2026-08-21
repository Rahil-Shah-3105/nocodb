import SES from './SES';
import type { IEmailAdapter } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcEmailPlugin } from '~/types/nc-plugin';

class SESPlugin extends XcEmailPlugin {
  private static storageAdapter: SES;

  public getAdapter(): IEmailAdapter {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return SESPlugin.storageAdapter;
  }

  public async init(config: any): Promise<any> {
	logger.debug(`>>> Entering init(config=${config})`);
    SESPlugin.storageAdapter = new SES(config);
    await SESPlugin.storageAdapter.init();
	logger.debug(`<<< Exiting init(config=${config})`);
  }
}

export default SESPlugin;
