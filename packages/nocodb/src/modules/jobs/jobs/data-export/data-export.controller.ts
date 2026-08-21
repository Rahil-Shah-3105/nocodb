import {
  Body,
  Controller,
  HttpCode,
  Inject,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AppEvents } from 'nocodb-sdk';
import type { DataExportJobData } from '~/interface/Jobs';
const logger = new Logger('CacheMgr');
import { GlobalGuard } from '~/guards/global/global.guard';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { BasesService } from '~/services/bases.service';
import { Model, View } from '~/models';
import { JobTypes } from '~/interface/Jobs';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { IJobsService } from '~/modules/jobs/jobs-service.interface';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';
import { NcError } from '~/helpers/catchError';
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class DataExportController {
  constructor(
    @Inject('JobsService') protected readonly jobsService: IJobsService,
    protected readonly basesService: BasesService,
    protected readonly appHooksService: AppHooksService,
  ) {}

  @Post(['/api/v2/export/:viewId/:exportAs'])
  @HttpCode(200)
  // TODO add new ACL
  @Acl('dataList')
  async exportModelData(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Param('exportAs') exportAs: 'csv' | 'json' | 'excel' | 'ics',
    @Body() options: DataExportJobData['options'],
  ) {
	logger.debug(`>>> Entering exportModelData(context=${context},req=${req},viewId=${viewId},exportAs=${exportAs},options=${options})`);
	const _start_exportModelData = Date.now();
    const view = await View.get(context, viewId);

	logger.debug(`exportModelData(context=${context},req=${req},viewId=${viewId},exportAs=${exportAs},options=${options}): view → ${view}`);
    if (!view) NcError.viewNotFound(viewId);

    const job = await this.jobsService.add(JobTypes.DataExport, {
      context,
      options: {
        ...(options ?? {}),
        // includeByteOrderMark when export is triggered from controller
        includeByteOrderMark: true,
      },
      modelId: view.fk_model_id,
      viewId,
      user: req.user,
      exportAs,
      ncSiteUrl: req.ncSiteUrl,
      locale:
        (req.headers?.['accept-language'] || '').split(',')[0] || undefined,
    });

	logger.debug(`exportModelData(context=${context},req=${req},viewId=${viewId},exportAs=${exportAs},options=${options}): job → ${job}`);
    const table = await Model.get(context, view.fk_model_id);
	logger.debug(`exportModelData(context=${context},req=${req},viewId=${viewId},exportAs=${exportAs},options=${options}): table → ${table}`);

    if (table) {
      this.appHooksService.emit(AppEvents.DATA_EXPORT, {
        context,
        req,
        view,
        table,
        type: exportAs,
      });
    }

    return {
      id: job.id,
      name: job.name,
    };
	logger.debug(`<<< Exiting exportModelData(context=${context},req=${req},viewId=${viewId},exportAs=${exportAs},options=${options})`);
  }
}
