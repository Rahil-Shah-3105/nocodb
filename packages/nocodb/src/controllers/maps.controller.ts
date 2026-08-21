const logger = new Logger('CacheMgr');
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { MapUpdateReqType, ViewCreateReqType } from 'nocodb-sdk';
import { GlobalGuard } from '~/guards/global/global.guard';
import { MapsService } from '~/services/maps.service';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class MapsController {
  constructor(protected readonly mapsService: MapsService) {}

  @Get(['/api/v1/db/meta/maps/:mapViewId', '/api/v2/meta/maps/:mapViewId'])
  @Acl('mapViewGet')
  async mapViewGet(
    @TenantContext() context: NcContext,
    @Param('mapViewId') mapViewId: string,
  ) {
	logger.debug(`>>> Entering mapViewGet(context=${context},mapViewId=${mapViewId})`);
	logger.debug(`<<< Exiting mapViewGet(context=${context},mapViewId=${mapViewId})`);
    return await this.mapsService.mapViewGet(context, { mapViewId });
  }

  @Post([
    '/api/v1/db/meta/tables/:tableId/maps',
    '/api/v2/meta/tables/:tableId/maps',
  ])
  @HttpCode(200)
  @Acl('mapViewCreate')
  async mapViewCreate(
    @TenantContext() context: NcContext,
    @Param('tableId') tableId: string,
    @Body() body: ViewCreateReqType,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering mapViewCreate(context=${context},tableId=${tableId},body=${body},req=${req})`);
    const view = await this.mapsService.mapViewCreate(context, {
      tableId,
      map: body,
      user: req.user,
      req,
    });
	logger.debug(`mapViewCreate(context=${context},tableId=${tableId},body=${body},req=${req}): view → ${view}`);
	logger.debug(`<<< Exiting mapViewCreate(context=${context},tableId=${tableId},body=${body},req=${req})`);
    return view;
  }

  @Patch(['/api/v1/db/meta/maps/:mapViewId', '/api/v2/meta/maps/:mapViewId'])
  @Acl('mapViewUpdate')
  async mapViewUpdate(
    @TenantContext() context: NcContext,
    @Param('mapViewId') mapViewId: string,
    @Body() body: MapUpdateReqType,

    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering mapViewUpdate(context=${context},mapViewId=${mapViewId},body=${body},req=${req})`);
	logger.debug(`<<< Exiting mapViewUpdate(context=${context},mapViewId=${mapViewId},body=${body},req=${req})`);
    return await this.mapsService.mapViewUpdate(context, {
      mapViewId: mapViewId,
      map: body,
      req,
    });
  }
}
