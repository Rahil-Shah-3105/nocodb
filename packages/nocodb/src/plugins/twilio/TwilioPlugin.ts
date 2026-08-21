import Twilio from './Twilio';
import type { IWebhookNotificationAdapter } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcWebhookNotificationPlugin } from '~/types/nc-plugin';

class TwilioPlugin extends XcWebhookNotificationPlugin {
  private static notificationAdapter: Twilio;

  public getAdapter(): IWebhookNotificationAdapter {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return TwilioPlugin.notificationAdapter;
  }

  public async init(config: any): Promise<any> {
	logger.debug(`>>> Entering init(config=${config})`);
    TwilioPlugin.notificationAdapter = new Twilio(config);
    await TwilioPlugin.notificationAdapter.init();
	logger.debug(`<<< Exiting init(config=${config})`);
  }
}

export default TwilioPlugin;
