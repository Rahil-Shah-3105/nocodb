const logger = new Logger('CacheMgr');
import {
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { GlobalGuard } from '~/guards/global/global.guard';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { NcError } from '~/helpers/catchError';
import { JobTypes } from '~/interface/Jobs';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { IJobsService } from '~/modules/jobs/jobs-service.interface';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class MetaSyncController {
  constructor(
    @Inject('JobsService') private readonly jobsService: IJobsService,
  ) {}

  @Post([
    '/api/v1/db/meta/projects/:baseId/meta-diff',
    '/api/v2/meta/bases/:baseId/meta-diff',
  ])
  @HttpCode(200)
  @Acl('metaDiffSync', {
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async metaDiffSync(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering metaDiffSync(context=${context},baseId=${baseId},req=${req})`);
    const jobs = await this.jobsService.jobList();
    const fnd = jobs.find(
      (j) => j.name === JobTypes.MetaSync && j.data.baseId === baseId,
    );

	logger.debug(`metaDiffSync(context=${context},baseId=${baseId},req=${req}): jobs → ${jobs}`);
    if (fnd) {
      NcError.badRequest('Meta sync already in progress for this base');
    }

    const job = await this.jobsService.add(JobTypes.MetaSync, {
      context,
      baseId,
      sourceId: 'all',
      user: req.user,
      req,
    });

	logger.debug(`metaDiffSync(context=${context},baseId=${baseId},req=${req}): job → ${job}`);
	logger.debug(`<<< Exiting metaDiffSync(context=${context},baseId=${baseId},req=${req})`);
    return { id: job.id };
  }

  @Post([
    '/api/v1/db/meta/projects/:baseId/meta-diff/:sourceId',
    '/api/v2/meta/bases/:baseId/meta-diff/:sourceId',
  ])
  @HttpCode(200)
  @Acl('baseMetaDiffSync', {
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async baseMetaDiffSync(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Param('sourceId') sourceId: string,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering baseMetaDiffSync(context=${context},baseId=${baseId},sourceId=${sourceId},req=${req})`);
    const jobs = await this.jobsService.jobList();
    const fnd = jobs.find(
      (j) =>
        j.name === JobTypes.MetaSync &&
        j.data.baseId === baseId &&
        (j.data.baseId === baseId || j.data.baseId === 'all'),
    );

	logger.debug(`baseMetaDiffSync(context=${context},baseId=${baseId},sourceId=${sourceId},req=${req}): jobs → ${jobs}`);
    if (fnd) {
      NcError.badRequest('Meta sync already in progress for this base');
    }

    const job = await this.jobsService.add(JobTypes.MetaSync, {
      context,
      baseId,
      sourceId,
      user: req.user,
      req,
    });

	logger.debug(`baseMetaDiffSync(context=${context},baseId=${baseId},sourceId=${sourceId},req=${req}): job → ${job}`);
	logger.debug(`<<< Exiting baseMetaDiffSync(context=${context},baseId=${baseId},sourceId=${sourceId},req=${req})`);
    return { id: job.id };
  }

  @Get([
    '/api/v1/db/meta/projects/:baseId/meta-diff',
    '/api/v2/meta/bases/:baseId/meta-diff',
  ])
  @Acl('metaDiff', {
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async metaDiff(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering metaDiff(context=${context},baseId=${baseId},req=${req})`);
    const jobs = await this.jobsService.jobList();
    const fnd = jobs.find(
      (j) => j.name === JobTypes.MetaDiff && j.data.baseId === baseId,
    );

	logger.debug(`metaDiff(context=${context},baseId=${baseId},req=${req}): jobs → ${jobs}`);
    if (fnd) {
      return { id: fnd.id };
    }

    const job = await this.jobsService.add(JobTypes.MetaDiff, {
      context,
      baseId,
      sourceId: 'all',
      user: req.user,
      req,
    });

	logger.debug(`metaDiff(context=${context},baseId=${baseId},req=${req}): job → ${job}`);
	logger.debug(`<<< Exiting metaDiff(context=${context},baseId=${baseId},req=${req})`);
    return { id: job.id };
  }

  @Get([
    '/api/v1/db/meta/projects/:baseId/meta-diff/:sourceId',
    '/api/v2/meta/bases/:baseId/meta-diff/:sourceId',
  ])
  @Acl('metaDiff', {
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async baseMetaDiff(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Param('sourceId') sourceId: string,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering baseMetaDiff(context=${context},baseId=${baseId},sourceId=${sourceId},req=${req})`);
    const jobs = await this.jobsService.jobList();
    const fnd = jobs.find(
      (j) =>
        j.name === JobTypes.MetaDiff &&
        j.data.baseId === baseId &&
        (j.data.sourceId === sourceId || j.data.sourceId === 'all'),
    );

	logger.debug(`baseMetaDiff(context=${context},baseId=${baseId},sourceId=${sourceId},req=${req}): jobs → ${jobs}`);
    if (fnd) {
      return { id: fnd.id };
    }

    const job = await this.jobsService.add(JobTypes.MetaDiff, {
      context,
      baseId,
      sourceId,
      user: req.user,
      req,
    });

	logger.debug(`baseMetaDiff(context=${context},baseId=${baseId},sourceId=${sourceId},req=${req}): job → ${job}`);
	logger.debug(`<<< Exiting baseMetaDiff(context=${context},baseId=${baseId},sourceId=${sourceId},req=${req})`);
    return { id: job.id };
  }
}
