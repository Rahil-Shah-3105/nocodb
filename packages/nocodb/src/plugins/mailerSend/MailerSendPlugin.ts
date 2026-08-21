import MailerSend from './MailerSend';
import type { IEmailAdapter } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcEmailPlugin } from '~/types/nc-plugin';

class MailerSendPlugin extends XcEmailPlugin {
  private static storageAdapter: MailerSend;

  public getAdapter(): IEmailAdapter {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return MailerSendPlugin.storageAdapter;
  }

  public async init(config: any): Promise<any> {
	logger.debug(`>>> Entering init(config=${config})`);
    MailerSendPlugin.storageAdapter = new MailerSend(config);
    await MailerSendPlugin.storageAdapter.init();
	logger.debug(`<<< Exiting init(config=${config})`);
  }
}

export default MailerSendPlugin;
