const logger = new Logger('CacheMgr');
import { BaseWidgetHandler } from '~/db/widgets/base-widget.handler';

export async function getWidgetHandler(..._params: any) {
logger.debug(`>>> Entering getWidgetHandler(_params=${_params})`);
logger.debug(`<<< Exiting getWidgetHandler(_params=${_params})`);
  return new BaseWidgetHandler();
}
