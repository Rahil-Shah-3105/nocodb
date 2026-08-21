import Slack from './Slack';
import type { IWebhookNotificationAdapter } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcWebhookNotificationPlugin } from '~/types/nc-plugin';

class SlackPlugin extends XcWebhookNotificationPlugin {
  private static notificationAdapter: Slack;

  public getAdapter(): IWebhookNotificationAdapter {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return SlackPlugin.notificationAdapter;
  }

  public async init(_config: any): Promise<any> {
	logger.debug(`>>> Entering init(_config=${_config})`);
    SlackPlugin.notificationAdapter = new Slack();
    await SlackPlugin.notificationAdapter.init();
	logger.debug(`<<< Exiting init(_config=${_config})`);
  }
}

export default SlackPlugin;
