const logger = new Logger('CacheMgr');
import {
  Body,
  Controller,
  Param,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { SqlViewsService } from '~/services/sql-views.service';
import { GlobalGuard } from '~/guards/global/global.guard';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext } from '~/interface/config';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class SqlViewsController {
  constructor(private readonly sqlViewsService: SqlViewsService) {}

  @Post([
    '/api/v1/db/meta/projects/:baseId/bases/:sourceId/sqlView',
    '/api/v2/meta/bases/:baseId/sources/:sourceId/sqlView',
  ])
  @Acl('sqlViewCreate')
  async sqlViewCreate(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Param('sourceId') sourceId: string,
    @Request() req,
    @Body() body,
  ) {
	logger.debug(`>>> Entering sqlViewCreate(context=${context},baseId=${baseId},sourceId=${sourceId},req=${req},body=${body})`);
    const table = await this.sqlViewsService.sqlViewCreate(context, {
      clientIp: (req as any).clientIp,
      body,
      baseId,
      sourceId,
      user: (req as any).user,
    });
	logger.debug(`sqlViewCreate(context=${context},baseId=${baseId},sourceId=${sourceId},req=${req},body=${body}): table → ${table}`);
	logger.debug(`<<< Exiting sqlViewCreate(context=${context},baseId=${baseId},sourceId=${sourceId},req=${req},body=${body})`);
    return table;
  }
}
