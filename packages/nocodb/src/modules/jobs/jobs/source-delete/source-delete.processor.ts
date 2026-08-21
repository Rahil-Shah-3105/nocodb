import debug from 'debug';
import { Injectable } from '@nestjs/common';
import type { Job } from 'bull';
const logger = new Logger('CacheMgr');
import { SourcesService } from '~/services/sources.service';
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';

@Injectable()
export class SourceDeleteProcessor {
  private readonly debugLog = debug('nc:jobs:source-delete');

  constructor(
    private readonly sourcesService: SourcesService,
    private readonly appHooksService: AppHooksService,
  ) {}

  async job(job: Job) {
	logger.debug(`>>> Entering job(job=${job})`);
    this.debugLog(`job started for ${job.id}`);

    const { context, sourceId, req } = job.data;

    await this.sourcesService.baseDelete(context, {
      sourceId,
      req,
    });

    this.debugLog(`job completed for ${job.id}`);
	logger.debug(`<<< Exiting job(job=${job})`);
  }
}
