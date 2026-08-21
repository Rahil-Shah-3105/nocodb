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
import { SortCreateV3Type, SortUpdateV3Type } from 'nocodb-sdk';
import { GlobalGuard } from '~/guards/global/global.guard';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';
import { SortsV3Service } from '~/services/v3/sorts-v3.service';
import { PREFIX_APIV3_METABASE } from '~/constants/controllers';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class SortsV3Controller {
  constructor(private readonly sortsV3Service: SortsV3Service) {}

  @Get([
    `${PREFIX_APIV3_METABASE}/tables/:tableId/views/:viewId/sorts`,
    `${PREFIX_APIV3_METABASE}/views/:viewId/sorts`,
  ])
  @Acl('sortList')
  async sortList(
    @TenantContext() context: NcContext,
    @Param('viewId') viewId: string,
  ) {
	logger.debug(`>>> Entering sortList(context=${context},viewId=${viewId})`);
    return {
      list: await this.sortsV3Service.sortList(context, {
        viewId,
      }),
    };
	logger.debug(`<<< Exiting sortList(context=${context},viewId=${viewId})`);
  }

  @Post([
    `${PREFIX_APIV3_METABASE}/tables/:tableId/views/:viewId/sorts`,
    `${PREFIX_APIV3_METABASE}/views/:viewId/sorts`,
  ])
  @HttpCode(200)
  @Acl('sortCreate')
  async sortCreate(
    @TenantContext() context: NcContext,
    @Param('viewId') viewId: string,
    @Body() body: SortCreateV3Type,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering sortCreate(context=${context},viewId=${viewId},body=${body},req=${req})`);
    const sort = await this.sortsV3Service.sortCreate(context, {
      sort: body,
      viewId,
      req,
    });
	logger.debug(`sortCreate(context=${context},viewId=${viewId},body=${body},req=${req}): sort → ${sort}`);
	logger.debug(`<<< Exiting sortCreate(context=${context},viewId=${viewId},body=${body},req=${req})`);
    return sort;
  }

  @Patch([
    `${PREFIX_APIV3_METABASE}/tables/:tableId/views/:viewId/sorts`,
    `${PREFIX_APIV3_METABASE}/views/:viewId/sorts`,
  ])
  @Acl('sortUpdate')
  async sortUpdate(
    @TenantContext() context: NcContext,
    @Body() body: SortUpdateV3Type,
    @Param('viewId') viewId: string,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering sortUpdate(context=${context},body=${body},viewId=${viewId},req=${req})`);
    const sort = await this.sortsV3Service.sortUpdate(context, {
      sortId: body.id,
      sort: body,
      req,
      viewId,
    });
	logger.debug(`sortUpdate(context=${context},body=${body},viewId=${viewId},req=${req}): sort → ${sort}`);
	logger.debug(`<<< Exiting sortUpdate(context=${context},body=${body},viewId=${viewId},req=${req})`);
    return sort;
  }

  @Delete([
    `${PREFIX_APIV3_METABASE}/tables/:tableId/views/:viewId/sorts`,
    `${PREFIX_APIV3_METABASE}/views/:viewId/sorts`,
  ])
  @Acl('sortDelete')
  async sortDelete(
    @TenantContext() context: NcContext,
    @Body() body: { id: string },
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
  ) {
	logger.debug(`>>> Entering sortDelete(context=${context},body=${body},req=${req},viewId=${viewId})`);
    await this.sortsV3Service.sortDelete(context, {
      viewId,
      sortId: body.id,
      req,
    });
	logger.debug(`<<< Exiting sortDelete(context=${context},body=${body},req=${req},viewId=${viewId})`);
    return {};
  }
}
