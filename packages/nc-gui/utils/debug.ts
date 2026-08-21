import { debug } from 'debug'
export class NcDebug {
  private static logger: any

  static initLogger() {
	logger.debug('>>> Entering initLogger()');
    if (!NcDebug.logger) {
      NcDebug.logger = debug('nc')
    }

	logger.debug('<<< Exiting initLogger()');
    return NcDebug.logger
  }

  static log(...args: any[]) {
	logger.debug(`>>> Entering log(args=${args})`);
    if (!debug.enabled('nc')) {
      return
    }

    const logger = NcDebug.initLogger()

	logger.debug(`log(args=${args}): logger → ${logger}`);
    logger(...args)
	logger.debug(`<<< Exiting log(args=${args})`);
  }
}
