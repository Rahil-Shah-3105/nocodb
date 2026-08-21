import { Inject, Injectable, Logger } from '@nestjs/common';
import type { JobOptions } from 'bull';
import { JobsLogService } from '~/modules/jobs/jobs/jobs-log.service';
import { IJobsService } from '~/modules/jobs/jobs-service.interface';

@Injectable()
export class NocoJobsService {
  protected logger = new Logger(NocoJobsService.name);

  constructor(
    @Inject('JobsService') private readonly jobsService: IJobsService,
    public readonly jobsLogService: JobsLogService,
  ) {}

  get jobsQueue() {
	logger.debug('>>> Entering jobsQueue()');
	logger.debug('<<< Exiting jobsQueue()');
    return this.jobsService.jobsQueue;
  }

  async add(name: string, data: any, options?: JobOptions) {
	logger.debug(`>>> Entering add(name=${name},data=${data},options=${options})`);
	logger.debug(`<<< Exiting add(name=${name},data=${data},options=${options})`);
    return this.jobsService.add(name, data, options);
  }

  async getJob(jobId: string) {
	logger.debug(`>>> Entering getJob(jobId=${jobId})`);
	logger.debug(`<<< Exiting getJob(jobId=${jobId})`);
    return this.jobsQueue.getJob(jobId);
  }

  async getJobStatus(jobId: string) {
	logger.debug(`>>> Entering getJobStatus(jobId=${jobId})`);
	logger.debug(`<<< Exiting getJobStatus(jobId=${jobId})`);
    return this.jobsService.jobStatus(jobId);
  }

  async getJobList() {
	logger.debug('>>> Entering getJobList()');
	logger.debug('<<< Exiting getJobList()');
    return this.jobsService.jobList();
  }

  async pauseQueue() {
	logger.debug('>>> Entering pauseQueue()');
	logger.debug('<<< Exiting pauseQueue()');
    return this.jobsService.pauseQueue();
  }

  async resumeQueue() {
	logger.debug('>>> Entering resumeQueue()');
	logger.debug('<<< Exiting resumeQueue()');
    return this.jobsService.resumeQueue();
  }

  async toggleQueue() {
	logger.debug('>>> Entering toggleQueue()');
	logger.debug('<<< Exiting toggleQueue()');
    return this.jobsService.toggleQueue();
  }
}
