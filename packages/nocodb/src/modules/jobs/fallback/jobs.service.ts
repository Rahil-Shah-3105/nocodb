import { Injectable } from '@nestjs/common';
import { getTrueCircularReplacer } from 'nocodb-sdk';
import type { OnModuleInit } from '@nestjs/common';
import { QueueService } from '~/modules/jobs/fallback/fallback-queue.service';
import {
  JobStatus,
  JobTypes,
  JobVersions,
  SKIP_STORING_JOB_META,
} from '~/interface/Jobs';
import { Job } from '~/models';
import { MetaTable, RootScopes } from '~/utils/globals';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

@Injectable()
export class JobsService implements OnModuleInit {
  constructor(private readonly fallbackQueueService: QueueService) {}

  async onModuleInit() {
	logger.debug('>>> Entering onModuleInit()');
    // await this.fallbackQueueService.add(
    //   JobTypes.DataExportCleanUp,
    //   {},
    //   {
    //     jobId: JobTypes.DataExportCleanUp,
    //     // run every 5 hours
    //     repeat: { cron: '* * * * *' },
    //   },
    // );

    await this.add(JobTypes.InitMigrationJobs, {});
	logger.debug('<<< Exiting onModuleInit()');
  }

  get jobsQueue() {
	logger.debug('>>> Entering jobsQueue()');
	logger.debug('<<< Exiting jobsQueue()');
    return this.fallbackQueueService;
  }

  async add(
    name: string,
    data: any,
    options?: {
      jobId?: string;
      delay?: number; // delay in ms
    },
  ) {
	logger.debug(`>>> Entering add(name=${name},data=${data},options=${options})`);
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

    const job = this.fallbackQueueService.add(name, data, {
      jobId: jobData.id,
      ...options,
    });

	logger.info(`add(name=${name}, data=${data}, options=${options}): API call took ${Date.now() - _start_add} ms`);
	logger.debug(`<<< Exiting add(name=${name},data=${data},options=${options})`);
    return job;
  }

  async jobStatus(jobId: string) {
	logger.debug(`>>> Entering jobStatus(jobId=${jobId})`);
	logger.debug(`<<< Exiting jobStatus(jobId=${jobId})`);
    return await (
      await this.fallbackQueueService.getJob(jobId)
    )?.status;
  }

  async jobList() {
	logger.debug('>>> Entering jobList()');
	logger.debug('<<< Exiting jobList()');
    return await this.fallbackQueueService.getJobs([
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
    await this.fallbackQueueService.queue.start();
	logger.debug('<<< Exiting resumeQueue()');
  }

  async pauseQueue() {
	logger.debug('>>> Entering pauseQueue()');
    await this.fallbackQueueService.queue.pause();
	logger.debug('<<< Exiting pauseQueue()');
  }
}
