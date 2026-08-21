const logger = new Logger('CacheMgr');
import { TimeGeneralHandler } from '~/db/field-handler/handlers/time/time.general.handler';

export class TimeMysqlHandler extends TimeGeneralHandler {
  override getTimeFormat(): string {
	logger.debug('>>> Entering getTimeFormat()');
	logger.debug('<<< Exiting getTimeFormat()');
    return 'YYYY-MM-DD HH:mm:ss';
  }
}
