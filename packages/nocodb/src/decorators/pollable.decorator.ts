import { Inject, Logger } from '@nestjs/common';
import { customAlphabet } from 'nanoid';
import { JobTypes } from '~/interface/Jobs';
import { NocoJobsService } from '~/services/noco-jobs.service';
import { serializeWorkerArgs } from '~/helpers/serialize-worker-args';

const nanoidv2 = customAlphabet('1234567890abcdefghijklmnopqrstuvwxyz', 14);

const logger = new Logger('Pollable');

/**
 * Decorator that makes a service method async-pollable.
 *
 * Instead of blocking until the method completes, the caller receives
 * { id: jobId } immediately. The actual work runs in the job queue
 * (Bull with Redis, or fallback p-queue). The frontend polls
 * /jobs/listen for the result.
 *
 * Usage:
 *   @Pollable()
 *   async predictSchema(context, params) { ... }
 *
 * The processor calls __original to bypass the decorator.
 */
export function Pollable(): MethodDecorator {
  const injectNocoJobsService = Inject(NocoJobsService);
logger.debug(`Pollable(): injectNocoJobsService → ${injectNocoJobsService}`);
logger.debug('>>> Entering Pollable()');

  return (target, key, descriptor: PropertyDescriptor) => {
    injectNocoJobsService(target, '_nocoJobsService');
	logger.debug('<<< Exiting Pollable()');

    const service = target.constructor.name;
    const method = key.toString();
    const originalMethod = descriptor.value;

    const wrappedFn = async function (...args: any[]) {
	logger.debug(`>>> Entering wrappedFn(args=${args})`);
      const nocoJobsService: NocoJobsService = this._nocoJobsService;

      if (!nocoJobsService) {
        logger.warn(
          `NocoJobsService not available for ${service}.${method} — executing synchronously (this should not happen in production)`,
        );
        return originalMethod.apply(this, args);
      }

      const serializedArgs = serializeWorkerArgs(args, method, service);
	logger.debug(`wrappedFn(args=${args}): serializedArgs → ${serializedArgs}`);

      const jobId = `job${nanoidv2()}`;

      const job = await nocoJobsService.add(
        JobTypes.UseWorker,
        { service, method, args: serializedArgs },
        { jobId },
      );

	logger.debug(`wrappedFn(args=${args}): jobId → ${jobId}`);
	logger.debug(`<<< Exiting wrappedFn(args=${args})`);
      return { id: job.id };
    };

    // Store original so UseWorkerProcessor can bypass the decorator
    wrappedFn['__original'] = originalMethod;

    descriptor.value = wrappedFn;

	logger.debug(`Pollable(): descriptor.value → ${descriptor.value}`);
    return descriptor;
  };
}
