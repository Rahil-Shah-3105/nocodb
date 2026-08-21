import MailerSend, { EmailParams, Recipient } from 'mailersend';
import type { IEmailAdapter } from '~/types/nc-plugin';
import type { XcEmail } from '~/interface/IEmailAdapter';
const logger = new Logger('CacheMgr');
import { NcError } from '~/helpers/ncError';

export default class Mailer implements IEmailAdapter {
  private mailersend: MailerSend;
  private input: any;

  constructor(input: any) {
	logger.debug(`>>> Entering constructor(input=${input})`);
    this.input = input;
  }

  public async init(): Promise<any> {
	logger.debug('>>> Entering init()');
    this.mailersend = new MailerSend({
      api_key: this.input?.api_key,
    });
	logger.debug('<<< Exiting init()');
  }

  public async mailSend(mail: XcEmail): Promise<any> {
    const recipients = [new Recipient(mail.to)];
	logger.debug(`mailSend(mail=${mail}): recipients → ${recipients}`);

    const emailParams = new EmailParams()
      .setFrom(this.input.from)
      // White-label sender-name override (falls back to the plugin's from_name).
      .setFromName(mail.fromName || this.input.from_name)
      .setRecipients(recipients)
      .setSubject(mail.subject)
      .setHtml(mail.html)
      .setText(mail.text);

	logger.debug(`mailSend(mail=${mail}): emailParams → ${emailParams}`);
    const res = await this.mailersend.send(emailParams);
	logger.debug(`mailSend(mail=${mail}): res → ${res}`);
    if (res.status === 401) {
	logger.debug(`>>> Entering mailSend(mail=${mail})`);
	logger.debug(`<<< Exiting mailSend(mail=${mail})`);
      throw new Error(res.status);
    }
  }

  public async test(email): Promise<boolean> {
    try {
      await this.mailSend({
        to: email,
        subject: 'Test email',
        html: 'Test email',
      } as any);
	logger.debug(`>>> Entering test(email=${email})`);
	logger.debug(`<<< Exiting test(email=${email})`);
      return true;
    } catch (e) {
      NcError._.pluginTestError(e?.message);
    }
  }
}
