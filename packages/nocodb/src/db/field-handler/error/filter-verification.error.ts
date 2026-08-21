const logger = new Logger('CacheMgr');
export class FilterVerificationError extends Error {
  constructor(readonly errors: string[]) {
    super(`Filter verification failed, errors: ${errors.join(', ')}`);
	logger.debug(`>>> Entering constructor(string=${string})`);
	logger.debug(`<<< Exiting constructor(string=${string})`);
  }
}
