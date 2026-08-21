const logger = new Logger('CacheMgr');
import { Injectable } from '@nestjs/common';
import { packageInfo, T } from '~/utils';

@Injectable()
export class TelemetryService {
  protected defaultPayload: any;

  constructor() {
	logger.debug('>>> Entering constructor()');
    this.defaultPayload = {
      package_id: packageInfo.version,
    };
	logger.debug('<<< Exiting constructor()');
  }

  public sendEvent({
    evt_type: event,
    ...payload
  }: {
    evt_type: string;
    [key: string]: any;
  }) {
	logger.debug('>>> Entering sendEvent()');
    if (event === '$pageview') T.page({ ...payload, event });
    else T.event({ ...payload, event });
	logger.debug('<<< Exiting sendEvent()');
  }

  public async sendSystemEvent({
    event_type,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    ...payload
  }: {
    event_type: string;
    [key: string]: any;
  }) {}
}
