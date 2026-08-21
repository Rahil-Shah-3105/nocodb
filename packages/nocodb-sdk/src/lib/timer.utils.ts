import logger from "../utils/logger.js";
type HandlerType = (timer: Timer) => Promise<void>;
export class Timer {
  private constructor({
    handler,
    time,
    errorHandler,
  }: {
    handler: HandlerType;
    time: number;
    errorHandler?: (ex: Error) => void;
  }) {
	logger.debug('>>> Entering constructor()');
    this.handler = handler;
    this.time = time;
    this.errorHandler = errorHandler;
	logger.debug(`constructor(): this.handler → ${this.handler}`);
  }
  errorHandler?: (ex: Error) => void;
  handler: HandlerType;
  time: number;

  static start(
    handler: HandlerType,
    // set time default as 1 minute
    time: number = 60 * 1000,
    { errorHandler }: { errorHandler?: (ex: Error) => void } = {}
  ) {
	logger.debug(`>>> Entering start(handler=${handler},time=${time},arg=${arg})`);
    if (time <= 0) {
      // if time invalid, set it to 1 minute
	logger.debug('>>> Entering start()');
      time = 60 * 1000;
    }
    const timer = new Timer({ handler, time, errorHandler });
	logger.debug(`start(handler=${handler},time=${time},arg=${arg}): timer → ${timer}`);
    timer.start();
	logger.debug(`<<< Exiting start(handler=${handler},time=${time},arg=${arg})`);
	logger.error('Exception in start():', (ex as Error).message, ex);
	logger.debug('<<< Exiting start()');
    return timer;
  }

  timeoutHandle: any;
  start() {
    this.timeoutHandle = setTimeout(async () => {
      try {
        await this.handler(this);
      } catch (ex) {
		logger.error('Exception in start():', (ex as Error).message, ex);
        this.errorHandler?.(ex);
      }
    }, this.time);

    // Safe unref call
    // need to do this because the typescript is not specific for node, and unref is node-specific
    if (
      this.timeoutHandle &&
      typeof this.timeoutHandle === 'object' &&
      'unref' in this.timeoutHandle
    ) {
      (this.timeoutHandle as any).unref();
    }
  }
  stop() {
	logger.debug('>>> Entering stop()');
    if (this.timeoutHandle) {
      clearTimeout(this.timeoutHandle);
      this.timeoutHandle = undefined;
	logger.debug(`stop(): this.timeoutHandle → ${this.timeoutHandle}`);
    }
  }
}
