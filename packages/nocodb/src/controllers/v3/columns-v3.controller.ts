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
import {
  FieldOptionsAddReqV3Type,
  FieldOptionsDeleteReqV3Type,
  FieldUpdateV3Type,
  FieldV3Type,
} from 'nocodb-sdk';
import { GlobalGuard } from '~/guards/global/global.guard';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';
import { ColumnsV3Service } from '~/services/v3/columns-v3.service';
import { PREFIX_APIV3_METABASE } from '~/constants/controllers';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class ColumnsV3Controller {
  constructor(private readonly columnsV3Service: ColumnsV3Service) {}

  @Post([`${PREFIX_APIV3_METABASE}/tables/:tableId/fields`])
  @HttpCode(200)
  @Acl('columnAdd')
  async columnAdd(
    @TenantContext() context: NcContext,
    @Param('tableId') tableId: string,
    @Body() body: FieldV3Type,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering columnAdd(context=${context},tableId=${tableId},body=${body},req=${req})`);
	logger.debug(`<<< Exiting columnAdd(context=${context},tableId=${tableId},body=${body},req=${req})`);
    return await this.columnsV3Service.columnAdd(context, {
      tableId,
      column: body,
      req,
      user: req.user,
    });
  }

  @Patch([
    `${PREFIX_APIV3_METABASE}/tables/:tableId/fields/:columnId`,
    `${PREFIX_APIV3_METABASE}/fields/:columnId`,
  ])
  @Acl('columnUpdate')
  async columnUpdate(
    @TenantContext() context: NcContext,
    @Param('columnId') columnId: string,
    @Body() body: FieldUpdateV3Type,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering columnUpdate(context=${context},columnId=${columnId},body=${body},req=${req})`);
	logger.debug(`<<< Exiting columnUpdate(context=${context},columnId=${columnId},body=${body},req=${req})`);
    return await this.columnsV3Service.columnUpdate(context, {
      columnId: columnId,
      column: body,
      req,
      user: req.user,
    });
  }

  @Delete([
    `${PREFIX_APIV3_METABASE}/tables/:tableId/fields/:columnId`,
    `${PREFIX_APIV3_METABASE}/fields/:columnId`,
  ])
  @Acl('columnDelete')
  async columnDelete(
    @TenantContext() context: NcContext,
    @Param('columnId') columnId: string,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering columnDelete(context=${context},columnId=${columnId},req=${req})`);
	logger.debug(`<<< Exiting columnDelete(context=${context},columnId=${columnId},req=${req})`);
    return await this.columnsV3Service.columnDelete(context, {
      columnId,
      req,
    });
  }

  @Get([
    `${PREFIX_APIV3_METABASE}/tables/:tableId/fields/:columnId`,
    `${PREFIX_APIV3_METABASE}/fields/:columnId`,
  ])
  @Acl('columnGet')
  async columnGet(
    @TenantContext() context: NcContext,
    @Param('columnId') columnId: string,
  ) {
	logger.debug(`>>> Entering columnGet(context=${context},columnId=${columnId})`);
	logger.debug(`<<< Exiting columnGet(context=${context},columnId=${columnId})`);
    return await this.columnsV3Service.columnGet(context, { columnId });
  }

  @Post([`${PREFIX_APIV3_METABASE}/fields/:columnId/options`])
  @HttpCode(200)
  @Acl('columnUpdate')
  async columnOptionsAdd(
    @TenantContext() context: NcContext,
    @Param('columnId') columnId: string,
    @Body() body: FieldOptionsAddReqV3Type,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering columnOptionsAdd(context=${context},columnId=${columnId},body=${body},req=${req})`);
	logger.debug(`<<< Exiting columnOptionsAdd(context=${context},columnId=${columnId},body=${body},req=${req})`);
    return await this.columnsV3Service.columnOptionsAdd(context, {
      columnId,
      choices: body.choices,
      req,
      user: req.user,
    });
  }

  @Delete([`${PREFIX_APIV3_METABASE}/fields/:columnId/options`])
  @HttpCode(200)
  @Acl('columnUpdate')
  async columnOptionsDelete(
    @TenantContext() context: NcContext,
    @Param('columnId') columnId: string,
    @Body() body: FieldOptionsDeleteReqV3Type,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering columnOptionsDelete(context=${context},columnId=${columnId},body=${body},req=${req})`);
	logger.debug(`<<< Exiting columnOptionsDelete(context=${context},columnId=${columnId},body=${body},req=${req})`);
    return await this.columnsV3Service.columnOptionsDelete(context, {
      columnId,
      choices: body.choices,
      req,
      user: req.user,
    });
  }
}
