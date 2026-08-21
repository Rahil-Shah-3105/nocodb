import TwilioWhatsapp from './TwilioWhatsapp';
import type { IWebhookNotificationAdapter } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcWebhookNotificationPlugin } from '~/types/nc-plugin';

class TwilioWhatsappPlugin extends XcWebhookNotificationPlugin {
  private static notificationAdapter: TwilioWhatsapp;

  public getAdapter(): IWebhookNotificationAdapter {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return TwilioWhatsappPlugin.notificationAdapter;
  }

  public async init(config: any): Promise<any> {
	logger.debug(`>>> Entering init(config=${config})`);
    TwilioWhatsappPlugin.notificationAdapter = new TwilioWhatsapp(config);
    await TwilioWhatsappPlugin.notificationAdapter.init();
	logger.debug(`<<< Exiting init(config=${config})`);
  }
}

export default TwilioWhatsappPlugin;
