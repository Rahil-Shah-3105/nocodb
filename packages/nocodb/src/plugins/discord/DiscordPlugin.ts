import Discord from './Discord';
import type { IWebhookNotificationAdapter } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { XcWebhookNotificationPlugin } from '~/types/nc-plugin';

class DiscordPlugin extends XcWebhookNotificationPlugin {
  private static notificationAdapter: Discord;

  public getAdapter(): IWebhookNotificationAdapter {
	logger.debug('>>> Entering getAdapter()');
	logger.debug('<<< Exiting getAdapter()');
    return DiscordPlugin.notificationAdapter;
  }

  public async init(_config: any): Promise<any> {
	logger.debug(`>>> Entering init(_config=${_config})`);
    DiscordPlugin.notificationAdapter = new Discord();
    await DiscordPlugin.notificationAdapter.init();
	logger.debug(`<<< Exiting init(_config=${_config})`);
  }
}

export default DiscordPlugin;
