import twilio from 'twilio';
import type { IWebhookNotificationAdapter } from '~/types/nc-plugin';
const logger = new Logger('CacheMgr');

export default class TwilioWhatsapp implements IWebhookNotificationAdapter {
  private input: any;
  private client: any;

  constructor(input: any) {
	logger.debug(`>>> Entering constructor(input=${input})`);
    this.input = input;
  }

  public async init() {
	logger.debug('>>> Entering init()');
    this.client = twilio(this.input.sid, this.input.token);
	logger.debug('<<< Exiting init()');
  }

  public async sendMessage(content: string, payload: any): Promise<any> {
    for (const num of payload?.to?.split(/\s*?,\s*?/) || []) {
	logger.debug(`>>> Entering sendMessage(content=${content},payload=${payload})`);
      try {
        await this.client.messages.create({
          body: content,
          from: `whatsapp:${this.input.from}`,
          to: `whatsapp:${num}`,
        });
      } catch (e) {
        console.log(e);
		logger.debug(`<<< Exiting sendMessage(content=${content},payload=${payload})`);
        throw e;
      }
    }
  }
}
