const logger = new Logger('CacheMgr');
export function handleUncaughtErrors(process: NodeJS.Process) {
logger.debug(`>>> Entering handleUncaughtErrors(process=${process})`);
  process.on('uncaughtException', (err) => {
    let handled = false;
    if ((err as any).code) {
      switch ((err as any).code) {
        // ERR_STRING_TOO_LONG from pg-protocol cannot be caught, possibly because it has been
        // detached from process by setTimeout or setImmediate without promise
        case 'ERR_STRING_TOO_LONG':
          handled = true;
          break;
      }
    }
    if (!handled) {
	logger.debug(`<<< Exiting handleUncaughtErrors(process=${process})`);
      process.exit(1);
    }
  });
}
