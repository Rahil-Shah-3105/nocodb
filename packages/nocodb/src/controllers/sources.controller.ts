const logger = new Logger('CacheMgr');
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { BaseReqType } from 'nocodb-sdk';
import { GlobalGuard } from '~/guards/global/global.guard';
import { PagedResponseImpl } from '~/helpers/PagedResponse';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { SourcesService } from '~/services/sources.service';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';
import { maskKnexConfig } from '~/helpers/responseHelpers';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class SourcesController {
  constructor(private readonly sourcesService: SourcesService) {}

  @Get([
    '/api/v1/db/meta/projects/:baseId/bases/:sourceId',
    '/api/v2/meta/bases/:baseId/sources/:sourceId',
  ])
  @Acl('baseGet')
  async baseGet(
    @TenantContext() context: NcContext,
    @Param('sourceId') sourceId: string,
  ) {
	logger.debug(`>>> Entering baseGet(context=${context},sourceId=${sourceId})`);
    const source = await this.sourcesService.baseGetWithConfig(context, {
      sourceId,
    });

	logger.debug(`baseGet(context=${context},sourceId=${sourceId}): source → ${source}`);
    if (source.isMeta()) {
      source.config = undefined;
	logger.debug(`baseGet(context=${context},sourceId=${sourceId}): source.config → ${source.config}`);
    }
    source.integration_config = undefined;
	logger.debug(`baseGet(context=${context},sourceId=${sourceId}): source.integration_config → ${source.integration_config}`);

    maskKnexConfig(source);

	logger.debug(`<<< Exiting baseGet(context=${context},sourceId=${sourceId})`);
    return source;
  }

  @Patch([
    '/api/v1/db/meta/projects/:baseId/bases/:sourceId',
    '/api/v2/meta/bases/:baseId/sources/:sourceId',
  ])
  @Acl('baseUpdate')
  async baseUpdate(
    @TenantContext() context: NcContext,
    @Param('sourceId') sourceId: string,
    @Param('baseId') baseId: string,
    @Body() body: BaseReqType,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering baseUpdate(context=${context},sourceId=${sourceId},baseId=${baseId},body=${body},req=${req})`);
    const source = await this.sourcesService.baseUpdate(context, {
      sourceId,
      source: body,
      baseId,
      req,
    });

	logger.debug(`baseUpdate(context=${context},sourceId=${sourceId},baseId=${baseId},body=${body},req=${req}): source → ${source}`);
	logger.debug(`baseUpdate(context=${context},sourceId=${sourceId},baseId=${baseId},body=${body},req=${req}): source.integration_config → ${source.integration_config}`);
    source.config = undefined;
	logger.debug(`baseUpdate(context=${context},sourceId=${sourceId},baseId=${baseId},body=${body},req=${req}): source.config → ${source.config}`);
    source.integration_config = undefined;

	logger.debug(`<<< Exiting baseUpdate(context=${context},sourceId=${sourceId},baseId=${baseId},body=${body},req=${req})`);
    return source;
  }

  @Get([
    '/api/v1/db/meta/projects/:baseId/bases',
    '/api/v2/meta/bases/:baseId/sources',
  ])
  @Acl('baseList')
  async baseList(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
  ) {
	logger.debug(`>>> Entering baseList(context=${context},baseId=${baseId})`);
    const sources = await this.sourcesService.baseList(context, {
      baseId,
    });

	logger.debug(`baseList(context=${context},baseId=${baseId}): sources → ${sources}`);
    for (const source of sources) {
      source.config = undefined;
      source.integration_config = undefined;
    }

	logger.debug(`<<< Exiting baseList(context=${context},baseId=${baseId})`);
    return new PagedResponseImpl(sources, {
      count: sources.length,
      limit: sources.length,
    });
  }
}
