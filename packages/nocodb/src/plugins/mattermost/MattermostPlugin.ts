import Mattermost from './Mattermost';
import type { IWebhookNotificationAdapter } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcWebhookNotificationPlugin } from '~/types/nc-plugin';

class MattermostPlugin extends XcWebhookNotificationPlugin {
  private static notificationAdapter: Mattermost;

  public getAdapter(): IWebhookNotificationAdapter {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return MattermostPlugin.notificationAdapter;
  }

  public async init(_config: any): Promise<any> {
	logger.debug(`>>> Entering init(_config=${_config})`);
    MattermostPlugin.notificationAdapter = new Mattermost();
    await MattermostPlugin.notificationAdapter.init();
	logger.debug(`<<< Exiting init(_config=${_config})`);
  }
}

export default MattermostPlugin;
