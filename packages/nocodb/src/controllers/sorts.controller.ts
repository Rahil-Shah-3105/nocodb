const logger = new Logger('CacheMgr');
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SortReqType } from 'nocodb-sdk';
import { GlobalGuard } from '~/guards/global/global.guard';
import { PagedResponseImpl } from '~/helpers/PagedResponse';
import { SortsService } from '~/services/sorts.service';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class SortsController {
  constructor(private readonly sortsService: SortsService) {}

  @Get([
    '/api/v1/db/meta/views/:viewId/sorts/',
    '/api/v2/meta/views/:viewId/sorts/',
  ])
  @Acl('sortList')
  async sortList(
    @TenantContext() context: NcContext,
    @Param('viewId') viewId: string,
  ) {
	logger.debug(`>>> Entering sortList(context=${context},viewId=${viewId})`);
    return new PagedResponseImpl(
      await this.sortsService.sortList(context, {
        viewId,
      }),
    );
  }

  @Post([
    '/api/v1/db/meta/views/:viewId/sorts/',
    '/api/v2/meta/views/:viewId/sorts/',
  ])
  @HttpCode(200)
  @Acl('sortCreate')
  async sortCreate(
    @TenantContext() context: NcContext,
    @Param('viewId') viewId: string,
    @Body() body: SortReqType,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering sortCreate(context=${context},viewId=${viewId},body=${body},req=${req})`);
    const sort = await this.sortsService.sortCreate(context, {
      sort: body,
      viewId,
      req,
    });
	logger.debug(`sortCreate(context=${context},viewId=${viewId},body=${body},req=${req}): sort → ${sort}`);
    return sort;
  }

  @Get(['/api/v1/db/meta/sorts/:sortId', '/api/v2/meta/sorts/:sortId'])
  @Acl('sortGet')
  async sortGet(
    @TenantContext() context: NcContext,
    @Param('sortId') sortId: string,
  ) {
	logger.debug(`>>> Entering sortGet(context=${context},sortId=${sortId})`);
    const sort = await this.sortsService.sortGet(context, {
      sortId,
    });
	logger.debug(`sortGet(context=${context},sortId=${sortId}): sort → ${sort}`);
    return sort;
  }

  @Patch(['/api/v1/db/meta/sorts/:sortId', '/api/v2/meta/sorts/:sortId'])
  @Acl('sortUpdate')
  async sortUpdate(
    @TenantContext() context: NcContext,
    @Param('sortId') sortId: string,
    @Body() body: SortReqType,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering sortUpdate(context=${context},sortId=${sortId},body=${body},req=${req})`);
    const sort = await this.sortsService.sortUpdate(context, {
      sortId,
      sort: body,
      req,
    });
	logger.debug(`sortUpdate(context=${context},sortId=${sortId},body=${body},req=${req}): sort → ${sort}`);
    return sort;
  }

  @Delete(['/api/v1/db/meta/sorts/:sortId', '/api/v2/meta/sorts/:sortId'])
  @Acl('sortDelete')
  async sortDelete(
    @TenantContext() context: NcContext,
    @Param('sortId') sortId: string,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering sortDelete(context=${context},sortId=${sortId},req=${req})`);
    const sort = await this.sortsService.sortDelete(context, {
      sortId,
      req,
    });
	logger.debug(`sortDelete(context=${context},sortId=${sortId},req=${req}): sort → ${sort}`);
    return sort;
  }
}
