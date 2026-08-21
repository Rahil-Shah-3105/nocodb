import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { IEventEmitter } from './event-emitter.interface';
const logger = new Logger('CacheMgr');

export class NestjsEventEmitter implements IEventEmitter {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  emit(event: string, data: any): void {
	logger.debug(`>>> Entering emit(event=${event},data=${data})`);
    this.eventEmitter.emit(event, data);
	logger.debug(`<<< Exiting emit(event=${event},data=${data})`);
  }

  on(event: string, listener: (...args: any[]) => void) {
    this.eventEmitter.on(event, listener);
    return () => this.eventEmitter.removeListener(event, listener);
  }

  removeListener(event: string, listener: (...args: any[]) => void): void {
    this.eventEmitter.removeListener(event, listener);
  }

  removeAllListeners(event?: string): void {
	logger.debug(`>>> Entering removeAllListeners(event=${event})`);
    this.eventEmitter.removeAllListeners(event);
	logger.debug(`<<< Exiting removeAllListeners(event=${event})`);
  }
}
