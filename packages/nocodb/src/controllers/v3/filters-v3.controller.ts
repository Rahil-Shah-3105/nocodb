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
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { FilterCreateV3Type, FilterUpdateV3Type } from 'nocodb-sdk';
import { GlobalGuard } from '~/guards/global/global.guard';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';
import { FiltersV3Service } from '~/services/v3/filters-v3.service';
import { PREFIX_APIV3_METABASE } from '~/constants/controllers';

type Filter = {
  field_id: string; // Replace with the actual type if not string
  operator: string; // Replace with the actual type if not string
  value: any; // Replace with the actual type if not any
};

type FilterGroupLevel3 = {
  group_operator: 'AND' | 'OR';
  filters: Filter[];
};

type FilterGroupLevel2 = {
  group_operator: 'AND' | 'OR';
  filters: (Filter | FilterGroupLevel3)[];
};

type FilterGroupLevel1 = {
  group_operator: 'AND' | 'OR';
  filters: (Filter | FilterGroupLevel2)[];
};

export type FilterGroup = FilterGroupLevel1;

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class FiltersV3Controller {
  constructor(protected readonly filtersV3Service: FiltersV3Service) {}

  @Get([
    `${PREFIX_APIV3_METABASE}/tables/:tableId/views/:viewId/filters`,
    `${PREFIX_APIV3_METABASE}/views/:viewId/filters`,
  ])
  @Acl('filterList')
  async filterList(
    @TenantContext() context: NcContext,
    @Param('viewId') viewId: string,
    @Param('hookId') hookId: string,
  ) {
	logger.debug(`>>> Entering filterList(context=${context},viewId=${viewId},hookId=${hookId})`);
    return {
      list: await this.filtersV3Service.filterList(context, {
        viewId,
        hookId,
      }),
    };
	logger.debug(`<<< Exiting filterList(context=${context},viewId=${viewId},hookId=${hookId})`);
  }

  @Post([
    `${PREFIX_APIV3_METABASE}/tables/:tableId/views/:viewId/filters`,

    `${PREFIX_APIV3_METABASE}/views/:viewId/filters`,
    `${PREFIX_APIV3_METABASE}/hooks/:hookId/filters`,
    `${PREFIX_APIV3_METABASE}/links/:linkColumnId/filters`,
  ])
  @HttpCode(200)
  @Acl('filterCreate')
  async filterCreate(
    @TenantContext() context: NcContext,
    @Param('viewId') viewId: string,
    @Param('linkColumnId') linkColumnId: string,
    @Param('hookId') hookId: string,
    @Body() body: FilterCreateV3Type,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering filterCreate(context=${context},viewId=${viewId},linkColumnId=${linkColumnId},hookId=${hookId},body=${body},req=${req})`);
    const filter = await this.filtersV3Service.filterCreate(context, {
      filter: body,
      viewId: viewId,
      user: req.user,
      req,
    });
	logger.debug(`filterCreate(context=${context},viewId=${viewId},linkColumnId=${linkColumnId},hookId=${hookId},body=${body},req=${req}): filter → ${filter}`);
	logger.debug(`<<< Exiting filterCreate(context=${context},viewId=${viewId},linkColumnId=${linkColumnId},hookId=${hookId},body=${body},req=${req})`);
    return filter;
  }

  @Patch([
    `${PREFIX_APIV3_METABASE}/tables/:tableId/views/:viewId/filters`,
    `${PREFIX_APIV3_METABASE}/views/:viewId/filters`,
  ])
  @Acl('filterUpdate')
  async filterUpdate(
    @TenantContext() context: NcContext,
    @Body() body: FilterUpdateV3Type,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
  ) {
	logger.debug(`>>> Entering filterUpdate(context=${context},body=${body},req=${req},viewId=${viewId})`);
    const filter = await this.filtersV3Service.filterUpdate(context, {
      filterId: body.id,
      filter: body,
      user: req.user,
      viewId,
      req,
    });
	logger.debug(`filterUpdate(context=${context},body=${body},req=${req},viewId=${viewId}): filter → ${filter}`);
	logger.debug(`<<< Exiting filterUpdate(context=${context},body=${body},req=${req},viewId=${viewId})`);
    return filter;
  }

  @Put([
    `${PREFIX_APIV3_METABASE}/tables/:tableId/views/:viewId/filters`,
    `${PREFIX_APIV3_METABASE}/views/:viewId/filters`,
  ])
  @Acl('filterUpdate')
  async filterReplace(
    @TenantContext() context: NcContext,
    @Body() body: FilterCreateV3Type,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
  ) {
	logger.debug(`>>> Entering filterReplace(context=${context},body=${body},req=${req},viewId=${viewId})`);
    const filter = await this.filtersV3Service.filterReplace(context, {
      filter: body,
      user: req.user,
      req,
      viewId,
    });
	logger.debug(`filterReplace(context=${context},body=${body},req=${req},viewId=${viewId}): filter → ${filter}`);
	logger.debug(`<<< Exiting filterReplace(context=${context},body=${body},req=${req},viewId=${viewId})`);
    return filter;
  }

  @Delete([
    `${PREFIX_APIV3_METABASE}/tables/:tableId/views/:viewId/filters`,
    `${PREFIX_APIV3_METABASE}/views/:viewId/filters`,
  ])
  @Acl('filterDelete')
  async filterDelete(
    @TenantContext() context: NcContext,
    @Param('viewId') viewId: string,
    @Body() body: { id: string },
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering filterDelete(context=${context},viewId=${viewId},body=${body},req=${req})`);
    const filter = await this.filtersV3Service.filterDelete(context, {
      req,
      viewId,
      filterId: body.id,
    });
	logger.debug(`filterDelete(context=${context},viewId=${viewId},body=${body},req=${req}): filter → ${filter}`);
	logger.debug(`<<< Exiting filterDelete(context=${context},viewId=${viewId},body=${body},req=${req})`);
    return filter;
  }
}
