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
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { DataTableService } from '~/services/data-table.service';
import { parseHrtimeToMilliSeconds } from '~/helpers';
import { DataApiLimiterGuard } from '~/guards/data-api-limiter.guard';
import { GlobalGuard } from '~/guards/global/global.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';

@Controller()
@UseGuards(DataApiLimiterGuard, GlobalGuard)
export class DataTableController {
  constructor(protected readonly dataTableService: DataTableService) {}

  // todo: Handle the error case where view doesnt belong to model
  @Get('/api/v2/tables/:modelId/records')
  @Acl('dataList')
  async dataList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Res() res: Response,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
    @Query('includeSortAndFilterColumns')
    includeSortAndFilterColumns: string,
  ) {
	logger.debug(`>>> Entering dataList(context=${context},req=${req},res=${res},modelId=${modelId},viewId=${viewId},includeSortAndFilterColumns=${includeSortAndFilterColumns})`);
    context.cache = true;
    const startTime = process.hrtime();
    const responseData = await this.dataTableService.dataList(context, {
      query: req.query,
      modelId: modelId,
      viewId: viewId,
      includeSortAndFilterColumns: includeSortAndFilterColumns === 'true',
      user: req.user,
    });
    const elapsedSeconds = parseHrtimeToMilliSeconds(process.hrtime(startTime));
	logger.debug(`dataList(context=${context},req=${req},res=${res},modelId=${modelId},viewId=${viewId},includeSortAndFilterColumns=${includeSortAndFilterColumns}): responseData → ${responseData}`);
	logger.debug(`dataList(context=${context},req=${req},res=${res},modelId=${modelId},viewId=${viewId},includeSortAndFilterColumns=${includeSortAndFilterColumns}): elapsedSeconds → ${elapsedSeconds}`);
	logger.debug(`dataList(context=${context},req=${req},res=${res},modelId=${modelId},viewId=${viewId},includeSortAndFilterColumns=${includeSortAndFilterColumns}): context.cache → ${context.cache}`);
    res.setHeader('xc-db-response', elapsedSeconds);
    res.json(responseData);
  }

  @Get(['/api/v2/tables/:modelId/records/count'])
  @Acl('dataCount')
  async dataCount(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Res() res: Response,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
  ) {
	logger.debug(`>>> Entering dataCount(context=${context},req=${req},res=${res},modelId=${modelId},viewId=${viewId})`);
    context.cache = true;
    const countResult = await this.dataTableService.dataCount(context, {
      query: req.query,
      modelId,
      viewId,
      user: req.user,
    });

	logger.debug(`dataCount(context=${context},req=${req},res=${res},modelId=${modelId},viewId=${viewId}): countResult → ${countResult}`);
	logger.debug(`dataCount(context=${context},req=${req},res=${res},modelId=${modelId},viewId=${viewId}): context.cache → ${context.cache}`);
    res.json(countResult);
  }

  @Post(['/api/v2/tables/:modelId/records'])
  @HttpCode(200)
  @Acl('dataInsert')
  async dataInsert(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
    @Body() body: any,
    @Query('undo') undo: any,
  ) {
	logger.debug(`>>> Entering dataInsert(context=${context},req=${req},modelId=${modelId},viewId=${viewId},body=${body},undo=${undo})`);
	logger.debug(`<<< Exiting dataInsert(context=${context},req=${req},modelId=${modelId},viewId=${viewId},body=${body},undo=${undo})`);
    return await this.dataTableService.dataInsert(context, {
      modelId: modelId,
      body: body,
      viewId,
      cookie: req,
      undo: undo === 'true',
      user: req.user,
    });
  }

  @Patch(['/api/v2/tables/:modelId/records'])
  @Acl('dataUpdate')
  async dataUpdate(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
    @Param('rowId') _rowId: string,
  ) {
	logger.debug(`>>> Entering dataUpdate(context=${context},req=${req},modelId=${modelId},viewId=${viewId},_rowId=${_rowId})`);
	logger.debug(`<<< Exiting dataUpdate(context=${context},req=${req},modelId=${modelId},viewId=${viewId},_rowId=${_rowId})`);
    return await this.dataTableService.dataUpdate(context, {
      modelId: modelId,
      body: req.body,
      cookie: req,
      viewId,
      user: req.user,
    });
  }

  @Delete(['/api/v2/tables/:modelId/records'])
  @Acl('dataDelete')
  async dataDelete(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
    @Param('rowId') _rowId: string,
  ) {
	logger.debug(`>>> Entering dataDelete(context=${context},req=${req},modelId=${modelId},viewId=${viewId},_rowId=${_rowId})`);
	logger.debug(`<<< Exiting dataDelete(context=${context},req=${req},modelId=${modelId},viewId=${viewId},_rowId=${_rowId})`);
    return await this.dataTableService.dataDelete(context, {
      modelId: modelId,
      cookie: req,
      viewId,
      body: req.body,
      user: req.user,
    });
  }

  @Get(['/api/v2/tables/:modelId/aggregate'])
  @Acl('dataAggregate')
  async dataAggregate(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
  ) {
	logger.debug(`>>> Entering dataAggregate(context=${context},req=${req},modelId=${modelId},viewId=${viewId})`);
    context.cache = true;
	logger.debug(`<<< Exiting dataAggregate(context=${context},req=${req},modelId=${modelId},viewId=${viewId})`);
    return await this.dataTableService.dataAggregate(context, {
      query: req.query,
      modelId,
      viewId,
      user: req.user,
    });
  }

  @Post(['/api/v2/tables/:modelId/bulk/datalist'])
  @Acl('dataList')
  async bulkDataList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
  ) {
	logger.debug(`>>> Entering bulkDataList(context=${context},req=${req},modelId=${modelId},viewId=${viewId})`);
	logger.debug(`<<< Exiting bulkDataList(context=${context},req=${req},modelId=${modelId},viewId=${viewId})`);
    return await this.dataTableService.bulkDataList(context, {
      query: req.query,
      modelId,
      viewId,
      body: req.body,
      user: req.user,
    });
  }

  @Get(['/api/v2/tables/:modelId/records/:rowId'])
  @Acl('dataRead')
  async dataRead(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
    @Param('rowId') rowId: string,
  ) {
	logger.debug(`>>> Entering dataRead(context=${context},req=${req},modelId=${modelId},viewId=${viewId},rowId=${rowId})`);
    context.cache = true;
	logger.debug(`<<< Exiting dataRead(context=${context},req=${req},modelId=${modelId},viewId=${viewId},rowId=${rowId})`);
    return await this.dataTableService.dataRead(context, {
      modelId,
      rowId: rowId,
      query: req.query,
      viewId,
      user: req.user,
    });
  }

  @Post(['/api/v2/tables/:modelId/records/:rowId/move'])
  @Acl('dataUpdate')
  async rowMove(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('modelId') modelId: string,
    @Param('rowId') rowId: string,
    @Query('before') before: string,
  ) {
	logger.debug(`>>> Entering rowMove(context=${context},req=${req},modelId=${modelId},rowId=${rowId},before=${before})`);
	logger.debug(`<<< Exiting rowMove(context=${context},req=${req},modelId=${modelId},rowId=${rowId},before=${before})`);
    return await this.dataTableService.dataMove(context, {
      modelId: modelId,
      rowId: rowId,
      beforeRowId: before,
      cookie: req,
      user: req.user,
    });
  }

  @Get(['/api/v2/tables/:modelId/links/:columnId/records/:rowId'])
  @Acl('nestedDataList')
  async nestedDataList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
    @Param('columnId') columnId: string,
    @Param('rowId') rowId: string,
  ) {
	logger.debug(`>>> Entering nestedDataList(context=${context},req=${req},modelId=${modelId},viewId=${viewId},columnId=${columnId},rowId=${rowId})`);
    context.cache = true;
	logger.debug(`<<< Exiting nestedDataList(context=${context},req=${req},modelId=${modelId},viewId=${viewId},columnId=${columnId},rowId=${rowId})`);
    return await this.dataTableService.nestedDataList(context, {
      modelId,
      rowId: rowId,
      query: req.query,
      viewId,
      columnId,
      user: req.user,
    });
  }

  @Post(['/api/v2/tables/:modelId/links/:columnId/records/:rowId'])
  @Acl('nestedDataLink')
  async nestedLink(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
    @Param('columnId') columnId: string,
    @Param('rowId') rowId: string,
    @Body()
    refRowIds:
      | string
      | string[]
      | number
      | number[]
      | Record<string, any>
      | Record<string, any>[],
  ) {
    return await this.dataTableService.nestedLink(context, {
      modelId,
      rowId: rowId,
      query: req.query,
      viewId,
      columnId,
      refRowIds,
      cookie: req,
      user: req.user,
    });
  }

  // Per-link reorder is exposed only via the internal-operations API
  // (`nestedDataReorder` in UiPost.operations) — the same channel row reorder
  // uses — so the tenant context (workspace + base) is carried in the URL and
  // resolves on EE/cloud. The public /api/v2/tables REST route is intentionally
  // not provided (it can't resolve the workspace for a GUI-session request on a
  // shared host). The service method lives in DataTableService.nestedReorder.

  @Delete(['/api/v2/tables/:modelId/links/:columnId/records/:rowId'])
  @Acl('nestedDataUnlink')
  async nestedUnlink(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
    @Param('columnId') columnId: string,
    @Param('rowId') rowId: string,
    @Body()
    refRowIds: string | string[] | number | number[] | Record<string, any>,
  ) {
	logger.debug(`>>> Entering nestedUnlink(context=${context},req=${req},modelId=${modelId},viewId=${viewId},columnId=${columnId},rowId=${rowId},refRowIds=${refRowIds})`);
	logger.debug(`<<< Exiting nestedUnlink(context=${context},req=${req},modelId=${modelId},viewId=${viewId},columnId=${columnId},rowId=${rowId},refRowIds=${refRowIds})`);
    return await this.dataTableService.nestedUnlink(context, {
      modelId,
      rowId: rowId,
      query: req.query,
      viewId,
      columnId,
      refRowIds,
      cookie: req,
      user: req.user,
    });
  }

  // todo: naming
  @Post(['/api/v2/tables/:modelId/links/:columnId/records'])
  @Acl('nestedDataListCopyPasteOrDeleteAll')
  async nestedListCopyPasteOrDeleteAll(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
    @Param('columnId') columnId: string,
    @Body()
    data: {
      operation: 'copy' | 'paste';
      rowId: string;
      columnId: string;
      fk_related_model_id: string;
    }[],
  ) {
	logger.debug(`>>> Entering nestedListCopyPasteOrDeleteAll(context=${context},req=${req},modelId=${modelId},viewId=${viewId},columnId=${columnId},data=${data})`);
	logger.debug(`<<< Exiting nestedListCopyPasteOrDeleteAll(context=${context},req=${req},modelId=${modelId},viewId=${viewId},columnId=${columnId},data=${data})`);
    return await this.dataTableService.nestedListCopyPasteOrDeleteAll(context, {
      modelId,
      query: req.query,
      viewId,
      columnId,
      data,
      cookie: req,
      user: req.user,
    });
  }

  @Post(['/api/v2/tables/:modelId/bulk/aggregate'])
  @Acl('dataAggregate')
  async bulkAggregate(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('modelId') modelId: string,
    @Query('viewId') viewId: string,
  ) {
	logger.debug(`>>> Entering bulkAggregate(context=${context},req=${req},modelId=${modelId},viewId=${viewId})`);
    context.cache = true;
	logger.debug(`<<< Exiting bulkAggregate(context=${context},req=${req},modelId=${modelId},viewId=${viewId})`);
    return await this.dataTableService.bulkAggregate(context, {
      query: req.query,
      modelId,
      viewId,
      body: req.body,
    });
  }
}
