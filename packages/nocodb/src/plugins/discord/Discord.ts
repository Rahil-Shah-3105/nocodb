import axios from 'axios';
import { OperationSource } from 'nocodb-sdk';
import type { IWebhookNotificationAdapter } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');
import { getFilteredAgents } from '~/utils/ssrf';

export default class Discord implements IWebhookNotificationAdapter {
  public init(): Promise<any> {
	logger.debug('>>> Entering init()');
	logger.debug('<<< Exiting init()');
    return Promise.resolve(undefined);
  }

  public async sendMessage(content: string, payload: any): Promise<any> {
    for (const { webhook_url } of payload?.channels || []) {
	logger.debug(`>>> Entering sendMessage(content=${content},payload=${payload})`);
	const _start_sendMessage = Date.now();
      try {
		logger.info(`sendMessage(content=${content}, payload=${payload}): API call took ${Date.now() - _start_sendMessage} ms`);
		logger.debug(`<<< Exiting sendMessage(content=${content},payload=${payload})`);
        return await axios.post(
          webhook_url,
          { content },
          getFilteredAgents({
            url: webhook_url,
            source: OperationSource.PLUGINS,
          }),
        );
      } catch (e) {
        console.log(e);
        throw e;
      }
    }
  }
}
