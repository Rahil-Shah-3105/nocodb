import Teams from './Teams';
import type { IWebhookNotificationAdapter } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcWebhookNotificationPlugin } from '~/types/nc-plugin';

class TeamsPlugin extends XcWebhookNotificationPlugin {
  private static notificationAdapter: Teams;

  public getAdapter(): IWebhookNotificationAdapter {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return TeamsPlugin.notificationAdapter;
  }

  public async init(_config: any): Promise<any> {
	logger.debug(`>>> Entering init(_config=${_config})`);
    TeamsPlugin.notificationAdapter = new Teams();
    await TeamsPlugin.notificationAdapter.init();
	logger.debug(`<<< Exiting init(_config=${_config})`);
  }
}

export default TeamsPlugin;
