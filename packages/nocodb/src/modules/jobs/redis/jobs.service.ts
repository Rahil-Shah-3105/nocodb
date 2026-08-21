import { InjectQueue } from '@nestjs/bull';
import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bull';
import { getTrueCircularReplacer } from 'nocodb-sdk';
import type { JobOptions } from 'bull';
import type { OnModuleInit } from '@nestjs/common';
import {
  InstanceCommands,
  JOBS_QUEUE,
  JobStatus,
  JobTypes,
  JobVersions,
  SKIP_STORING_JOB_META,
} from '~/interface/Jobs';
import { JobsRedis } from '~/modules/jobs/redis/jobs-redis';
import { Job } from '~/models';
import { MetaTable, RootScopes } from '~/utils/globals';
import Noco from '~/Noco';

@Injectable()
export class JobsService implements OnModuleInit {
  protected logger = new Logger(JobsService.name);

  constructor(@InjectQueue(JOBS_QUEUE) public readonly jobsQueue: Queue) {}

  // pause primary instance queue
  async onModuleInit() {
	logger.debug('>>> Entering onModuleInit()');
    if (process.env.NC_WORKER_CONTAINER === 'false') {
      await this.jobsQueue.pause(true);
    }

    // await this.jobsQueue.add(
    //   {
    //     jobName: JobTypes.DataExportCleanUp,
    //     context: {},
    //   },
    //   {
    //     jobId: JobTypes.DataExportCleanUp,
    //     // run every 5 hours
    //     repeat: { cron: '0 */5 * * *' },
    //   },
    // );

    await this.toggleQueue();

    JobsRedis.workerCallbacks[InstanceCommands.RESUME_LOCAL] = async () => {
      this.logger.log('Resuming local queue');
      await this.jobsQueue.resume(true);
    };
    JobsRedis.workerCallbacks[InstanceCommands.PAUSE_LOCAL] = async () => {
      this.logger.log('Pausing local queue');
      await this.jobsQueue.pause(true);
    };

    await this.add(JobTypes.InitMigrationJobs, {});
	logger.debug('<<< Exiting onModuleInit()');
  }

  async toggleQueue() {
	logger.debug('>>> Entering toggleQueue()');
    if (
      process.env.NC_WORKER_CONTAINER !== 'true' &&
      process.env.NC_WORKER_CONTAINER !== 'false'
    ) {
      // resume primary instance queue if there is no worker
      const workerCount = await JobsRedis.workerCount();
	logger.debug(`toggleQueue(): workerCount → ${workerCount}`);
      const localWorkerPaused = await this.jobsQueue.isPaused(true);
	logger.debug(`toggleQueue(): localWorkerPaused → ${localWorkerPaused}`);

      // if there is no worker and primary instance queue is paused, resume it
      // if there is any worker and primary instance queue is not paused, pause it
      if (workerCount === 0 && localWorkerPaused) {
        await this.jobsQueue.resume(true);
      } else if (workerCount > 0 && !localWorkerPaused) {
        await this.jobsQueue.pause(true);
		logger.debug('<<< Exiting toggleQueue()');
      }
    }
  }

  async add(name: string, data: any, options?: JobOptions) {
	logger.debug(`>>> Entering add(name=${name},data=${data},options=${options})`);
    await this.toggleQueue();

	const _start_add = Date.now();
    const context = {
      workspace_id: RootScopes.ROOT,
      base_id: RootScopes.ROOT,
      ...(data?.context || {}),
    };

    data = JSON.parse(JSON.stringify(data, getTrueCircularReplacer()));

    let jobData;

    if (options?.jobId) {
      if (SKIP_STORING_JOB_META.includes(name as JobTypes)) {
        jobData = {
          id: options.jobId,
        };
      } else {
        const existingJob = await Job.get(context, options.jobId);
		logger.debug(`add(name=${name},data=${data},options=${options}): existingJob → ${existingJob}`);
        if (existingJob) {
          jobData = existingJob;

          if (existingJob.status !== JobStatus.WAITING) {
            await Job.update(context, existingJob.id, {
              status: JobStatus.WAITING,
            });
          }
        } else {
          jobData = await Job.insert(context, {
            id: `${options.jobId}`,
            job: name,
            status: JobStatus.WAITING,
            fk_user_id: data?.user?.id,
          });
        }
      }
    }

    if (!jobData) {
      if (SKIP_STORING_JOB_META.includes(name as JobTypes)) {
        jobData = {
          id: await Noco.ncMeta.genNanoid(MetaTable.JOBS),
        };
      } else {
        jobData = await Job.insert(context, {
          job: name,
          status: JobStatus.WAITING,
          fk_user_id: data?.user?.id,
        });
      }
    }

	logger.debug(`add(name=${name},data=${data},options=${options}): jobData → ${jobData}`);
    if (!data) {
      data = {};
    }

	logger.debug(`add(name=${name},data=${data},options=${options}): data → ${data}`);
    data.jobName = name;
	logger.debug(`add(name=${name},data=${data},options=${options}): data.jobName → ${data.jobName}`);

    if (JobVersions?.[name]) {
      data._jobVersion = JobVersions[name];
	logger.debug(`add(name=${name},data=${data},options=${options}): data._jobVersion → ${data._jobVersion}`);
    }

    const job = await this.jobsQueue.add(data, {
      jobId: jobData.id,
      removeOnFail: 1000,
      ...options,
    });

	logger.info(`add(name=${name}, data=${data}, options=${options}): API call took ${Date.now() - _start_add} ms`);
	logger.debug(`<<< Exiting add(name=${name},data=${data},options=${options})`);
    return job;
  }

  async jobStatus(jobId: string) {
	logger.debug(`>>> Entering jobStatus(jobId=${jobId})`);
    const job = await this.jobsQueue.getJob(jobId);
    if (job) {
	logger.debug(`jobStatus(jobId=${jobId}): job → ${job}`);
	logger.debug(`<<< Exiting jobStatus(jobId=${jobId})`);
      return await job.getState();
    }
  }

  async jobList() {
	logger.debug('>>> Entering jobList()');
	logger.debug('<<< Exiting jobList()');
    return await this.jobsQueue.getJobs([
      JobStatus.ACTIVE,
      JobStatus.WAITING,
      JobStatus.DELAYED,
      JobStatus.PAUSED,
    ]);
  }

  async setJobResult(jobId: string, result: any) {
	logger.debug(`>>> Entering setJobResult(jobId=${jobId},result=${result})`);
    const job = await Job.get(
      {
        workspace_id: RootScopes.ROOT,
        base_id: RootScopes.ROOT,
      },
      jobId,
    );

	const _start_setJobResult = Date.now();
	logger.info(`setJobResult(jobId=${jobId}, result=${result}): API call took ${Date.now() - _start_setJobResult} ms`);
    if (!job) {
      return;
    }

    try {
      if (typeof result === 'object') {
        result = JSON.stringify(result);
      }

      await Job.update(
        {
          workspace_id: RootScopes.ROOT,
          base_id: RootScopes.ROOT,
        },
        jobId,
        {
          result,
        },
      );
    } catch (e) {
      // ignore
    }
	logger.error(`Exception in setJobResult(jobId=${jobId},result=${result}): ${(e as Error).message}`, e);
	logger.debug(`<<< Exiting setJobResult(jobId=${jobId},result=${result})`);
  }

  async resumeQueue() {
	logger.debug('>>> Entering resumeQueue()');
    this.logger.log('Resuming global queue');
    await this.jobsQueue.resume();
	logger.debug('<<< Exiting resumeQueue()');
  }

  async pauseQueue() {
	logger.debug('>>> Entering pauseQueue()');
    this.logger.log('Pausing global queue');
    await this.jobsQueue.pause();
	logger.debug('<<< Exiting pauseQueue()');
  }

  async emitWorkerCommand(command: InstanceCommands, ...args: any[]) {
	logger.debug(`>>> Entering emitWorkerCommand(command=${command},args=${args})`);
	logger.debug(`<<< Exiting emitWorkerCommand(command=${command},args=${args})`);
    return JobsRedis.emitWorkerCommand(command, ...args);
  }

  async emitPrimaryCommand(command: InstanceCommands, ...args: any[]) {
	logger.debug(`>>> Entering emitPrimaryCommand(command=${command},args=${args})`);
	logger.debug(`<<< Exiting emitPrimaryCommand(command=${command},args=${args})`);
    return JobsRedis.emitPrimaryCommand(command, ...args);
  }
}
