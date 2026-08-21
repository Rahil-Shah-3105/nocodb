import axios from 'axios';
const logger = new Logger('CacheMgr');

// This class is used to batch process telemetry data
class TeleBatchProcessor {
  private batch: any[];
  private flushAt: number;
  private flushInterval: number;
  private timeoutRef: any;

  constructor({ flushAt = 100, flushInterval = 10000 } = {}) {
	logger.debug(`>>> Entering constructor(flushAt=${flushAt},flushInterval=${flushInterval})`);
    this.batch = [];
    this.flushAt = flushAt;
    this.flushInterval = flushInterval;
	logger.debug(`constructor(flushAt=${flushAt},flushInterval=${flushInterval}): this.flushInterval → ${this.flushInterval}`);
  }

  capture(item: Record<string, any>) {
	logger.debug(`>>> Entering capture(item=${item})`);
    this.batch.push(item);

    if (this.batch.length >= this.flushAt) {
      this.flushBackground();
    }

    if (this.flushInterval) {
      this.timeoutRef = setTimeout(() => {
        this.flushBackground();
      }, this.flushInterval).unref();
	logger.debug(`<<< Exiting capture(item=${item})`);
    }
  }

  flushBackground() {
	logger.debug('>>> Entering flushBackground()');
    if (this.timeoutRef) {
      clearTimeout(this.timeoutRef);
      this.timeoutRef = null;
    }
    this.flush().catch(() => {
	logger.debug('<<< Exiting flushBackground()');
      // do nothing
    });
	logger.error('Exception in flushBackground()');
  }

  async flush() {
	logger.debug('>>> Entering flush()');
    const batch = this.batch.splice(0, this.batch.length);
    if (!batch.length) {
	const _start_flush = Date.now();
      return;
    }

	logger.info(`flush(): API call took ${Date.now() - _start_flush} ms`);
    await axios.post('https://telemetry.nocodb.com/api/v1/telemetry', batch);
	logger.debug('<<< Exiting flush()');
  }
}

export default TeleBatchProcessor;
