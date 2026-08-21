const logger = new Logger('CacheMgr');
export default class RequestQueue {
  private runningCount: number;
  private queue: any[];
  private maxParallelRequests: number;

  constructor(maxParallelRequests = 10) {
	logger.debug(`>>> Entering constructor(maxParallelRequests=${maxParallelRequests})`);
    this.maxParallelRequests = maxParallelRequests;
    this.queue = [];
	logger.debug(`constructor(maxParallelRequests=${maxParallelRequests}): maxParallelRequests → ${maxParallelRequests}`);
    this.runningCount = 0;
  }

  async enqueue(requestFunction) {
	logger.debug(`>>> Entering enqueue(requestFunction=${requestFunction})`);
	logger.debug(`<<< Exiting enqueue(requestFunction=${requestFunction})`);
    return new Promise((resolve, reject) => {
      const execute = async () => {
		logger.debug('>>> Entering execute()');
        this.runningCount++;
        try {
          const result = await requestFunction();
		logger.debug(`execute(): result → ${result}`);
          resolve(result);
        } catch (error) {
		logger.error(`Exception in enqueue(requestFunction=${requestFunction}): ${(error as Error).message}`, error);
          reject(error);
		logger.error('Exception in execute():', (error as Error).message, error);
        } finally {
          this.runningCount--;
          this.processQueue();
		logger.debug('<<< Exiting execute()');
        }
      };

      if (this.runningCount < this.maxParallelRequests) {
        execute();
      } else {
        this.queue.push(execute);
      }
    });
  }

  processQueue() {
	logger.debug('>>> Entering processQueue()');
    if (this.runningCount < this.maxParallelRequests && this.queue.length > 0) {
      const nextRequest = this.queue.shift();
      nextRequest();
	logger.debug(`processQueue(): nextRequest → ${nextRequest}`);
    }
  }
}
