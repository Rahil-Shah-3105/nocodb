import nodemailer from 'nodemailer';
import type { IEmailAdapter } from '~/types/nc-plugin';
import type Mail from 'nodemailer/lib/mailer';
import type { XcEmail } from '~/interface/IEmailAdapter';
const logger = new Logger('CacheMgr');
import { NcError } from '~/helpers/ncError';
import { emailAddressOnly } from '~/helpers/emailFrom';

export default class SMTP implements IEmailAdapter {
  private transporter: Mail;
  private input: any;

  constructor(input: any) {
	logger.debug(`>>> Entering constructor(input=${input})`);
    this.input = input;
  }

  public async init(): Promise<any> {
	logger.debug('>>> Entering init()');
    const config = {
      name: this.input?.name,
      host: this.input?.host,
      port: parseInt(this.input?.port, 10),
      secure:
        typeof this.input?.secure === 'boolean'
          ? this.input?.secure
          : this.input?.secure === 'true',
      ignoreTLS:
        typeof this.input?.ignoreTLS === 'boolean'
          ? this.input?.ignoreTLS
          : this.input?.ignoreTLS === 'true',
      tls: {
        rejectUnauthorized:
          typeof this.input?.rejectUnauthorized === 'boolean'
            ? this.input?.rejectUnauthorized
            : this.input?.rejectUnauthorized === 'true',
      },
      ...(this.input?.username || this.input?.password
        ? {
            auth: {
              ...(this.input?.username ? { user: this.input?.username } : {}),
              ...(this.input?.password ? { pass: this.input?.password } : {}),
            },
          }
        : {}),
    };

	logger.debug(`init(): config → ${config}`);
    this.transporter = nodemailer.createTransport(config);
	logger.debug('<<< Exiting init()');
  }

  public async mailSend(mail: XcEmail): Promise<any> {
    if (this.transporter) {
	logger.debug(`>>> Entering mailSend(mail=${mail})`);
      const { fromName, ...rest } = mail;
      // Override only the display name (keep the configured/verified address)
      // when a sender name is supplied (white-label); otherwise unchanged.
      const from = fromName
        ? { name: fromName, address: emailAddressOnly(this.input.from) }
        : this.input.from;
      await this.transporter.sendMail({ ...rest, from });
	logger.debug(`<<< Exiting mailSend(mail=${mail})`);
    }
  }

  public async test(): Promise<boolean> {
    try {
      await this.mailSend({
        to: this.input.from,
        subject: 'Test email',
        html: 'Test email',
      } as any);
	logger.debug('>>> Entering test()');
	logger.debug('<<< Exiting test()');
      return true;
    } catch (e) {
      console.log('SMTP test error :: ', e);
      NcError.pluginTestError(e?.message);
    }
  }
}
