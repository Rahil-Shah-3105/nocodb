import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Job } from 'bull';
const logger = new Logger('CacheMgr');
import { JobEvents } from '~/interface/Jobs';

@Injectable()
export class JobsLogService {
  constructor(private eventEmitter: EventEmitter2) {}

  sendLog(job: Partial<Job>, data: { message: string }) {
	logger.debug(`>>> Entering sendLog(job=${job},data=${data})`);
    this.eventEmitter.emit(JobEvents.LOG, {
      id: job.id.toString(),
      data,
    });
	logger.debug(`<<< Exiting sendLog(job=${job},data=${data})`);
  }
}
