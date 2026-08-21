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
import { GlobalGuard } from '~/guards/global/global.guard';
import { DatasService } from '~/services/datas.service';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { DataApiLimiterGuard } from '~/guards/data-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';

@Controller()
@UseGuards(DataApiLimiterGuard, GlobalGuard)
export class DatasController {
  constructor(private readonly datasService: DatasService) {}

  @Get('/data/:viewId/')
  @Acl('dataList')
  async dataList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
  ) {
	logger.debug(`>>> Entering dataList(context=${context},req=${req},viewId=${viewId})`);
	logger.debug(`<<< Exiting dataList(context=${context},req=${req},viewId=${viewId})`);
    return await this.datasService.dataListByViewId(context, {
      viewId: viewId,
      query: req.query,
    });
  }

  @Get([
    '/data/:viewId/:rowId/mm/:colId',
    '/data/:viewId/:rowId/mo/:colId',
    '/data/:viewId/:rowId/om/:colId',
    '/data/:viewId/:rowId/oo/:colId',
  ])
  @Acl('mmList')
  async mmList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Param('colId') colId: string,
    @Param('rowId') rowId: string,
  ) {
	logger.debug(`>>> Entering mmList(context=${context},req=${req},viewId=${viewId},colId=${colId},rowId=${rowId})`);
	logger.debug(`<<< Exiting mmList(context=${context},req=${req},viewId=${viewId},colId=${colId},rowId=${rowId})`);
    return await this.datasService.mmList(context, {
      viewId: viewId,
      colId: colId,
      rowId: rowId,
      query: req.query,
    });
  }

  @Get([
    '/data/:viewId/:rowId/mm/:colId/exclude',
    '/data/:viewId/:rowId/mo/:colId/exclude',
    '/data/:viewId/:rowId/om/:colId/exclude',
  ])
  @Acl('mmExcludedList')
  async mmExcludedList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Param('colId') colId: string,
    @Param('rowId') rowId: string,
  ) {
	logger.debug(`>>> Entering mmExcludedList(context=${context},req=${req},viewId=${viewId},colId=${colId},rowId=${rowId})`);
	logger.debug(`<<< Exiting mmExcludedList(context=${context},req=${req},viewId=${viewId},colId=${colId},rowId=${rowId})`);
    return await this.datasService.mmExcludedList(context, {
      viewId: viewId,
      colId: colId,
      rowId: rowId,
      query: req.query,
    });
  }

  @Get('/data/:viewId/:rowId/oo/:colId/exclude')
  @Acl('ooExcludedList')
  async ooExcludedList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Param('colId') colId: string,
    @Param('rowId') rowId: string,
  ) {
	logger.debug(`>>> Entering ooExcludedList(context=${context},req=${req},viewId=${viewId},colId=${colId},rowId=${rowId})`);
	logger.debug(`<<< Exiting ooExcludedList(context=${context},req=${req},viewId=${viewId},colId=${colId},rowId=${rowId})`);
    return await this.datasService.ooExcludedList(context, {
      viewId: viewId,
      colId: colId,
      rowId: rowId,
      query: req.query,
    });
  }

  @Get('/data/:viewId/:rowId/hm/:colId/exclude')
  @Acl('hmExcludedList')
  async hmExcludedList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Param('colId') colId: string,
    @Param('rowId') rowId: string,
  ) {
	logger.debug(`>>> Entering hmExcludedList(context=${context},req=${req},viewId=${viewId},colId=${colId},rowId=${rowId})`);
    await this.datasService.hmExcludedList(context, {
      viewId: viewId,
      colId: colId,
      rowId: rowId,
      query: req.query,
    });
  }

  @Get('/data/:viewId/:rowId/bt/:colId/exclude')
  @Acl('btExcludedList')
  async btExcludedList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Param('colId') colId: string,
    @Param('rowId') rowId: string,
  ) {
	logger.debug(`>>> Entering btExcludedList(context=${context},req=${req},viewId=${viewId},colId=${colId},rowId=${rowId})`);
	logger.debug(`<<< Exiting btExcludedList(context=${context},req=${req},viewId=${viewId},colId=${colId},rowId=${rowId})`);
    return await this.datasService.btExcludedList(context, {
      viewId: viewId,
      colId: colId,
      rowId: rowId,
      query: req.query,
    });
  }

  @Get('/data/:viewId/:rowId/hm/:colId')
  @Acl('hmList')
  async hmList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Param('colId') colId: string,
    @Param('rowId') rowId: string,
  ) {
	logger.debug(`>>> Entering hmList(context=${context},req=${req},viewId=${viewId},colId=${colId},rowId=${rowId})`);
	logger.debug(`<<< Exiting hmList(context=${context},req=${req},viewId=${viewId},colId=${colId},rowId=${rowId})`);
    return await this.datasService.hmList(context, {
      viewId: viewId,
      colId: colId,
      rowId: rowId,
      query: req.query,
    });
  }

  @Get('/data/:viewId/:rowId')
  @Acl('dataRead')
  async dataRead(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Param('rowId') rowId: string,
  ) {
	logger.debug(`>>> Entering dataRead(context=${context},req=${req},viewId=${viewId},rowId=${rowId})`);
	logger.debug(`<<< Exiting dataRead(context=${context},req=${req},viewId=${viewId},rowId=${rowId})`);
    return await this.datasService.dataReadByViewId(context, {
      viewId,
      rowId,
      query: req.query,
    });
  }

  @Post('/data/:viewId/')
  @HttpCode(200)
  @Acl('dataInsert')
  async dataInsert(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Body() body: any,
  ) {
	logger.debug(`>>> Entering dataInsert(context=${context},req=${req},viewId=${viewId},body=${body})`);
	logger.debug(`<<< Exiting dataInsert(context=${context},req=${req},viewId=${viewId},body=${body})`);
    return await this.datasService.dataInsertByViewId(context, {
      viewId: viewId,
      body: body,
      cookie: req,
    });
  }

  @Patch('/data/:viewId/:rowId')
  @Acl('dataUpdate')
  async dataUpdate(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Param('rowId') rowId: string,
    @Body() body: any,
  ) {
	logger.debug(`>>> Entering dataUpdate(context=${context},req=${req},viewId=${viewId},rowId=${rowId},body=${body})`);
	logger.debug(`<<< Exiting dataUpdate(context=${context},req=${req},viewId=${viewId},rowId=${rowId},body=${body})`);
    return await this.datasService.dataUpdateByViewId(context, {
      viewId: viewId,
      rowId: rowId,
      body: body,
      cookie: req,
    });
  }

  @Delete('/data/:viewId/:rowId')
  @Acl('dataDelete')
  async dataDelete(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Param('rowId') rowId: string,
  ) {
	logger.debug(`>>> Entering dataDelete(context=${context},req=${req},viewId=${viewId},rowId=${rowId})`);
	logger.debug(`<<< Exiting dataDelete(context=${context},req=${req},viewId=${viewId},rowId=${rowId})`);
    return await this.datasService.dataDeleteByViewId(context, {
      viewId: viewId,
      rowId: rowId,
      cookie: req,
    });
  }

  @Delete('/data/:viewId/:rowId/:relationType/:colId/:childId')
  @Acl('relationDataDelete')
  async relationDataDelete(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Param('rowId') rowId: string,
    @Param('relationType') relationType: string,
    @Param('colId') colId: string,
    @Param('childId') childId: string,
  ) {
	logger.debug(`>>> Entering relationDataDelete(context=${context},req=${req},viewId=${viewId},rowId=${rowId},relationType=${relationType},colId=${colId},childId=${childId})`);
    await this.datasService.relationDataDelete(context, {
      viewId: viewId,
      colId: colId,
      childId: childId,
      rowId: rowId,
      cookie: req,
    });

	logger.debug(`<<< Exiting relationDataDelete(context=${context},req=${req},viewId=${viewId},rowId=${rowId},relationType=${relationType},colId=${colId},childId=${childId})`);
    return { msg: 'The relation data has been deleted successfully' };
  }

  @Post('/data/:viewId/:rowId/:relationType/:colId/:childId')
  @HttpCode(200)
  @Acl('relationDataAdd')
  async relationDataAdd(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('viewId') viewId: string,
    @Param('rowId') rowId: string,
    @Param('relationType') relationType: string,
    @Param('colId') colId: string,
    @Param('childId') childId: string,
  ) {
	logger.debug(`>>> Entering relationDataAdd(context=${context},req=${req},viewId=${viewId},rowId=${rowId},relationType=${relationType},colId=${colId},childId=${childId})`);
    await this.datasService.relationDataAdd(context, {
      viewId: viewId,
      colId: colId,
      childId: childId,
      rowId: rowId,
      cookie: req,
    });

	logger.debug(`<<< Exiting relationDataAdd(context=${context},req=${req},viewId=${viewId},rowId=${rowId},relationType=${relationType},colId=${colId},childId=${childId})`);
    return { msg: 'The relation data has been created successfully' };
  }
}
