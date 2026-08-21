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
import { GlobalGuard } from '~/guards/global/global.guard';
import { parseHrtimeToMilliSeconds } from '~/helpers';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { DatasService } from '~/services/datas.service';
import { DataApiLimiterGuard } from '~/guards/data-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';

@Controller()
@UseGuards(DataApiLimiterGuard, GlobalGuard)
export class DataAliasController {
  constructor(private readonly datasService: DatasService) {}

  // todo: Handle the error case where view doesnt belong to model
  @Get([
    '/api/v1/db/data/:orgs/:baseName/:tableName',
    '/api/v1/db/data/:orgs/:baseName/:tableName/views/:viewName',
  ])
  @Acl('dataList')
  async dataList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Res() res: Response,
    @Param('baseName') baseName: string,
    @Param('tableName') tableName: string,
    @Param('viewName') viewName: string,
    @Query('opt') opt: string,
    @Query('getHiddenColumns') getHiddenColumns: string,
    @Query('includeSortAndFilterColumns')
    includeSortAndFilterColumns: string,
  ) {
	logger.debug(`>>> Entering dataList(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName},opt=${opt},getHiddenColumns=${getHiddenColumns},includeSortAndFilterColumns=${includeSortAndFilterColumns})`);
    context.cache = true;
    const startTime = process.hrtime();
    const responseData = await this.datasService.dataList(context, {
      query: req.query,
      baseName: baseName,
      tableName: tableName,
      viewName: viewName,
      disableOptimization: opt === 'false',
      getHiddenColumns: getHiddenColumns === 'true',
      includeSortAndFilterColumns: includeSortAndFilterColumns === 'true',
      includeRowColorColumns: req.query.include_row_color === 'true',
      includeButtonFilterColumns:
        req.query.include_button_filter_columns === 'true',
    });
    const elapsedMilliSeconds = parseHrtimeToMilliSeconds(
      process.hrtime(startTime),
    );
    res.setHeader('xc-db-response', elapsedMilliSeconds);
	logger.debug(`dataList(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName},opt=${opt},getHiddenColumns=${getHiddenColumns},includeSortAndFilterColumns=${includeSortAndFilterColumns}): responseData → ${responseData}`);
	logger.debug(`dataList(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName},opt=${opt},getHiddenColumns=${getHiddenColumns},includeSortAndFilterColumns=${includeSortAndFilterColumns}): context.cache → ${context.cache}`);
    if (responseData['stats']) {
      responseData['stats'].apiHandlingTime = elapsedMilliSeconds;
    }

    res.json(responseData);
	logger.debug(`<<< Exiting dataList(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName},opt=${opt},getHiddenColumns=${getHiddenColumns},includeSortAndFilterColumns=${includeSortAndFilterColumns})`);
  }

  @Get([
    '/api/v1/db/data/:orgs/:baseName/:tableName/find-one',
    '/api/v1/db/data/:orgs/:baseName/:tableName/views/:viewName/find-one',
  ])
  @Acl('dataFindOne')
  async dataFindOne(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('baseName') baseName: string,
    @Param('tableName') tableName: string,
    @Param('viewName') viewName: string,
  ) {
	logger.debug(`>>> Entering dataFindOne(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName})`);
	logger.debug(`<<< Exiting dataFindOne(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName})`);
    return await this.datasService.dataFindOne(context, {
      query: req.query,
      baseName: baseName,
      tableName: tableName,
      viewName: viewName,
    });
  }

  @Get([
    '/api/v1/db/data/:orgs/:baseName/:tableName/groupby',
    '/api/v1/db/data/:orgs/:baseName/:tableName/views/:viewName/groupby',
  ])
  @Acl('dataGroupBy')
  async dataGroupBy(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('baseName') baseName: string,
    @Param('tableName') tableName: string,
    @Param('viewName') viewName: string,
  ) {
	logger.debug(`>>> Entering dataGroupBy(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName})`);
    context.cache = true;
	logger.debug(`<<< Exiting dataGroupBy(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName})`);
    return await this.datasService.dataGroupBy(context, {
      query: req.query,
      baseName: baseName,
      tableName: tableName,
      viewName: viewName,
    });
  }

  @Get([
    '/api/v1/db/data/:orgs/:baseName/:tableName/groupby/count',
    '/api/v1/db/data/:orgs/:baseName/:tableName/views/:viewName/groupby/count',
  ])
  @Acl('dataGroupBy')
  async dataGroupByCount(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('baseName') baseName: string,
    @Param('tableName') tableName: string,
    @Param('viewName') viewName: string,
  ) {
	logger.debug(`>>> Entering dataGroupByCount(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName})`);
    context.cache = true;
	logger.debug(`<<< Exiting dataGroupByCount(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName})`);
    return await this.datasService.dataGroupByCount(context, {
      query: req.query,
      baseName: baseName,
      tableName: tableName,
      viewName: viewName,
    });
  }

  @Get([
    '/api/v1/db/data/:orgs/:baseName/:tableName/count',
    '/api/v1/db/data/:orgs/:baseName/:tableName/views/:viewName/count',
  ])
  @Acl('dataCount')
  async dataCount(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Res() res: Response,
    @Param('baseName') baseName: string,
    @Param('tableName') tableName: string,
    @Param('viewName') viewName: string,
  ) {
	logger.debug(`>>> Entering dataCount(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName})`);
    context.cache = true;
    const countResult = await this.datasService.dataCount(context, {
      query: req.query,
      baseName: baseName,
      tableName: tableName,
      viewName: viewName,
    });

	logger.debug(`dataCount(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName}): countResult → ${countResult}`);
	logger.debug(`dataCount(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName}): context.cache → ${context.cache}`);
    res.json(countResult);
  }

  @Post([
    '/api/v1/db/data/:orgs/:baseName/:tableName',
    '/api/v1/db/data/:orgs/:baseName/:tableName/views/:viewName',
  ])
  @HttpCode(200)
  @Acl('dataInsert')
  async dataInsert(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('baseName') baseName: string,
    @Param('tableName') tableName: string,
    @Param('viewName') viewName: string,
    @Body() body: any,
    @Query('opt') opt: string,
    @Query('before') before: string,
    @Query('undo') undo: string,
  ) {
	logger.debug(`>>> Entering dataInsert(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName},body=${body},opt=${opt},before=${before},undo=${undo})`);
	logger.debug(`<<< Exiting dataInsert(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName},body=${body},opt=${opt},before=${before},undo=${undo})`);
    return await this.datasService.dataInsert(context, {
      baseName: baseName,
      tableName: tableName,
      viewName: viewName,
      body: body,
      cookie: req,
      disableOptimization: opt === 'false',
      query: {
        before,
        undo: undo === 'true',
      },
    });
  }

  @Patch([
    '/api/v1/db/data/:orgs/:baseName/:tableName/:rowId',
    '/api/v1/db/data/:orgs/:baseName/:tableName/views/:viewName/:rowId',
  ])
  @Acl('dataUpdate')
  async dataUpdate(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('baseName') baseName: string,
    @Param('tableName') tableName: string,
    @Param('viewName') viewName: string,
    @Param('rowId') rowId: string,
    @Query('opt') opt: string,
  ) {
	logger.debug(`>>> Entering dataUpdate(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName},rowId=${rowId},opt=${opt})`);
	logger.debug(`<<< Exiting dataUpdate(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName},rowId=${rowId},opt=${opt})`);
    return await this.datasService.dataUpdate(context, {
      baseName: baseName,
      tableName: tableName,
      viewName: viewName,
      body: req.body,
      cookie: req,
      rowId: rowId,
      disableOptimization: opt === 'false',
    });
  }

  @Delete([
    '/api/v1/db/data/:orgs/:baseName/:tableName/:rowId',
    '/api/v1/db/data/:orgs/:baseName/:tableName/views/:viewName/:rowId',
  ])
  @Acl('dataDelete')
  async dataDelete(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('baseName') baseName: string,
    @Param('tableName') tableName: string,
    @Param('viewName') viewName: string,
    @Param('rowId') rowId: string,
  ) {
	logger.debug(`>>> Entering dataDelete(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName},rowId=${rowId})`);
	logger.debug(`<<< Exiting dataDelete(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName},rowId=${rowId})`);
    return await this.datasService.dataDelete(context, {
      baseName: baseName,
      tableName: tableName,
      viewName: viewName,
      cookie: req,
      rowId: rowId,
    });
  }

  @Get([
    '/api/v1/db/data/:orgs/:baseName/:tableName/:rowId',
    '/api/v1/db/data/:orgs/:baseName/:tableName/views/:viewName/:rowId',
  ])
  @Acl('dataRead')
  async dataRead(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('baseName') baseName: string,
    @Param('tableName') tableName: string,
    @Param('viewName') viewName: string,
    @Param('rowId') rowId: string,
    @Query('opt') opt: string,
    @Query('getHiddenColumn') getHiddenColumn: string,
  ) {
	logger.debug(`>>> Entering dataRead(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName},rowId=${rowId},opt=${opt},getHiddenColumn=${getHiddenColumn})`);
    context.cache = true;
	logger.debug(`<<< Exiting dataRead(context=${context},req=${req},baseName=${baseName},tableName=${tableName},viewName=${viewName},rowId=${rowId},opt=${opt},getHiddenColumn=${getHiddenColumn})`);
    return await this.datasService.dataRead(context, {
      baseName: baseName,
      tableName: tableName,
      viewName: viewName,
      rowId: rowId,
      query: req.query,
      disableOptimization: opt === 'false',
      getHiddenColumn: getHiddenColumn === 'true',
    });
  }

  @Get([
    '/api/v1/db/data/:orgs/:baseName/:tableName/:rowId/exist',
    '/api/v1/db/data/:orgs/:baseName/:tableName/views/:viewName/:rowId/exist',
  ])
  @Acl('dataExist')
  async dataExist(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Res() res: Response,
    @Param('baseName') baseName: string,
    @Param('tableName') tableName: string,
    @Param('viewName') viewName: string,
    @Param('rowId') rowId: string,
  ) {
	logger.debug(`>>> Entering dataExist(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName},rowId=${rowId})`);
    context.cache = true;
    const exists = await this.datasService.dataExist(context, {
      baseName: baseName,
      tableName: tableName,
      viewName: viewName,
      rowId: rowId,
      query: req.query,
    });

	logger.debug(`dataExist(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName},rowId=${rowId}): exists → ${exists}`);
	logger.debug(`dataExist(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName},rowId=${rowId}): context.cache → ${context.cache}`);
    res.json(exists);
  }

  // todo: Handle the error case where view doesnt belong to model

  @Get([
    '/api/v1/db/data/:orgs/:baseName/:tableName/group/:columnId',
    '/api/v1/db/data/:orgs/:baseName/:tableName/views/:viewName/group/:columnId',
  ])
  @Acl('groupedDataList')
  async groupedDataList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Res() res: Response,
    @Param('baseName') baseName: string,
    @Param('tableName') tableName: string,
    @Param('viewName') viewName: string,
    @Param('columnId') columnId: string,
  ) {
	logger.debug(`>>> Entering groupedDataList(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName},columnId=${columnId})`);
    context.cache = true;
    const startTime = process.hrtime();
    const groupedData = await this.datasService.groupedDataList(context, {
      baseName: baseName,
      tableName: tableName,
      viewName: viewName,
      query: req.query,
      columnId: columnId,
    });
    const elapsedSeconds = parseHrtimeToMilliSeconds(process.hrtime(startTime));
	logger.debug(`groupedDataList(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName},columnId=${columnId}): groupedData → ${groupedData}`);
	logger.debug(`groupedDataList(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName},columnId=${columnId}): elapsedSeconds → ${elapsedSeconds}`);
    res.setHeader('xc-db-response', elapsedSeconds);
    res.json(groupedData);
	logger.debug(`<<< Exiting groupedDataList(context=${context},req=${req},res=${res},baseName=${baseName},tableName=${tableName},viewName=${viewName},columnId=${columnId})`);
  }
}
