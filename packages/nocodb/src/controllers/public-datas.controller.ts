const logger = new Logger('CacheMgr');
import {
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import { PublicDatasService } from '~/services/public-datas.service';
import { PublicApiLimiterGuard } from '~/guards/public-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';
import { Column, View } from '~/models';
import { AttachmentsService } from '~/services/attachments.service';
import { NcError } from '~/helpers/catchError';

@UseGuards(PublicApiLimiterGuard)
@Controller()
export class PublicDatasController {
  constructor(
    protected readonly publicDatasService: PublicDatasService,
    protected readonly attachmentsService: AttachmentsService,
  ) {}

  @Get([
    '/api/v1/db/public/shared-view/:sharedViewUuid/rows',
    '/api/v2/public/shared-view/:sharedViewUuid/rows',
  ])
  async dataList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
  ) {
	logger.debug(`>>> Entering dataList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    const pagedResponse = await this.publicDatasService.dataList(context, {
      query: req.query,
      password: req.headers?.['xc-password'] as string,
      sharedViewUuid,
    });
	logger.debug(`dataList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid}): pagedResponse → ${pagedResponse}`);
	logger.debug(`<<< Exiting dataList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    return pagedResponse;
  }

  @Get(['/api/v2/public/shared-view/:sharedViewUuid/count'])
  async dataCount(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
  ) {
	logger.debug(`>>> Entering dataCount(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    const pagedResponse = await this.publicDatasService.dataCount(context, {
      query: req.query,
      password: req.headers?.['xc-password'] as string,
      sharedViewUuid,
    });
	logger.debug(`dataCount(context=${context},req=${req},sharedViewUuid=${sharedViewUuid}): pagedResponse → ${pagedResponse}`);
	logger.debug(`<<< Exiting dataCount(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    return pagedResponse;
  }

  @Get([
    '/api/v1/db/public/shared-view/:sharedViewUuid/aggregate',
    '/api/v2/public/shared-view/:sharedViewUuid/aggregate',
  ])
  async dataAggregate(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
  ) {
	logger.debug(`>>> Entering dataAggregate(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    const response = await this.publicDatasService.dataAggregate(context, {
      query: req.query,
      password: req.headers?.['xc-password'] as string,
      sharedViewUuid,
    });

	logger.debug(`dataAggregate(context=${context},req=${req},sharedViewUuid=${sharedViewUuid}): response → ${response}`);
	logger.debug(`<<< Exiting dataAggregate(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    return response;
  }

  @Get([
    '/api/v1/db/public/shared-view/:sharedViewUuid/groupby',
    '/api/v2/public/shared-view/:sharedViewUuid/groupby',
  ])
  async dataGroupBy(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
  ) {
	logger.debug(`>>> Entering dataGroupBy(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
	logger.debug(`<<< Exiting dataGroupBy(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    return await this.publicDatasService.dataGroupBy(context, {
      query: req.query,
      password: req.headers?.['xc-password'] as string,
      sharedViewUuid: sharedViewUuid,
    });
  }

  @Get(['/api/v2/public/shared-view/:sharedViewUuid/groupby/count'])
  async dataGroupByCount(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
  ) {
	logger.debug(`>>> Entering dataGroupByCount(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
	logger.debug(`<<< Exiting dataGroupByCount(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    return await this.publicDatasService.dataGroupByCount(context, {
      query: req.query,
      password: req.headers?.['xc-password'] as string,
      sharedViewUuid: sharedViewUuid,
    });
  }

  @Get([
    '/api/v1/db/public/shared-view/:sharedViewUuid/group/:columnId',
    '/api/v2/public/shared-view/:sharedViewUuid/group/:columnId',
  ])
  async groupedDataList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
    @Param('columnId') columnId: string,
  ) {
	logger.debug(`>>> Entering groupedDataList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},columnId=${columnId})`);
    const groupedData = await this.publicDatasService.groupedDataList(context, {
      query: req.query,
      password: req.headers?.['xc-password'] as string,
      sharedViewUuid: sharedViewUuid,
      groupColumnId: columnId,
    });
	logger.debug(`groupedDataList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},columnId=${columnId}): groupedData → ${groupedData}`);
	logger.debug(`<<< Exiting groupedDataList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},columnId=${columnId})`);
    return groupedData;
  }

  @Post([
    '/api/v1/db/public/shared-view/:sharedViewUuid/rows',
    '/api/v2/public/shared-view/:sharedViewUuid/rows',
  ])
  @HttpCode(200)
  @UseInterceptors(AnyFilesInterceptor())
  async dataInsert(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
  ) {
	logger.debug(`>>> Entering dataInsert(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    const insertResult = await this.publicDatasService.dataInsert(context, {
      sharedViewUuid: sharedViewUuid,
      password: req.headers?.['xc-password'] as string,
      body: req.body?.data,
      siteUrl: (req as any).ncSiteUrl,
      files: req.files as any[],
      req,
    });

	logger.debug(`dataInsert(context=${context},req=${req},sharedViewUuid=${sharedViewUuid}): insertResult → ${insertResult}`);
	logger.debug(`<<< Exiting dataInsert(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    return insertResult;
  }

  @Get([
    '/api/v1/db/public/shared-view/:sharedViewUuid/nested/:columnId',
    '/api/v2/public/shared-view/:sharedViewUuid/nested/:columnId',
  ])
  async relDataList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
    @Param('columnId') columnId: string,
  ) {
	logger.debug(`>>> Entering relDataList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},columnId=${columnId})`);
    let rowData: any;

    if (req.query.rowData) {
      try {
        rowData = JSON.parse(req.query.rowData as string);
      } catch {
		logger.error(`Exception in relDataList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},columnId=${columnId}): (no error binding)`);
        rowData = {};
      }
    }

    const pagedResponse = await this.publicDatasService.relDataList(context, {
      query: req.query,
      password: req.headers?.['xc-password'] as string,
      sharedViewUuid: sharedViewUuid,
      columnId: columnId,
      rowData,
    });

	logger.debug(`<<< Exiting relDataList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},columnId=${columnId})`);
    return pagedResponse;
  }

  @Get([
    '/api/v1/db/public/shared-view/:sharedViewUuid/rows/:rowId/mm/:columnId',
    '/api/v2/public/shared-view/:sharedViewUuid/rows/:rowId/mm/:columnId',
    '/api/v1/db/public/shared-view/:sharedViewUuid/rows/:rowId/ln/:columnId',
    '/api/v2/public/shared-view/:sharedViewUuid/rows/:rowId/ln/:columnId',
    '/api/v1/db/public/shared-view/:sharedViewUuid/rows/:rowId/om/:columnId',
    '/api/v2/public/shared-view/:sharedViewUuid/rows/:rowId/om/:columnId',
  ])
  async publicMmList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
    @Param('rowId') rowId: string,
    @Param('columnId') columnId: string,
  ) {
	logger.debug(`>>> Entering publicMmList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},rowId=${rowId},columnId=${columnId})`);
    const paginatedResponse = await this.publicDatasService.publicMmList(
      context,
      {
        query: req.query,
        password: req.headers?.['xc-password'] as string,
        sharedViewUuid: sharedViewUuid,
        columnId: columnId,
        rowId: rowId,
      },
    );
	logger.debug(`<<< Exiting publicMmList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},rowId=${rowId},columnId=${columnId})`);
	logger.debug(`publicMmList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},rowId=${rowId},columnId=${columnId}): paginatedResponse → ${paginatedResponse}`);
    return paginatedResponse;
  }

  @Get([
    '/api/v1/db/public/shared-view/:sharedViewUuid/rows/:rowId/hm/:columnId',
    '/api/v2/public/shared-view/:sharedViewUuid/rows/:rowId/hm/:columnId',
  ])
  async publicHmList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
    @Param('rowId') rowId: string,
    @Param('columnId') columnId: string,
  ) {
	logger.debug(`>>> Entering publicHmList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},rowId=${rowId},columnId=${columnId})`);
    const paginatedResponse = await this.publicDatasService.publicHmList(
      context,
      {
        query: req.query,
        password: req.headers?.['xc-password'] as string,
        sharedViewUuid: sharedViewUuid,
        columnId: columnId,
        rowId: rowId,
      },
    );
	logger.debug(`<<< Exiting publicHmList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},rowId=${rowId},columnId=${columnId})`);
	logger.debug(`publicHmList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},rowId=${rowId},columnId=${columnId}): paginatedResponse → ${paginatedResponse}`);
    return paginatedResponse;
  }

  @Get(
    '/api/v2/public/shared-view/:sharedViewUuid/downloadAttachment/:columnId/:rowId',
  )
  async downloadPublicAttachment(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
    @Param('columnId') columnId: string,
    @Param('rowId') rowId: string,
    @Query('urlOrPath') urlOrPath: string,
  ) {
	logger.debug(`>>> Entering downloadPublicAttachment(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},columnId=${columnId},rowId=${rowId},urlOrPath=${urlOrPath})`);
	const _start_downloadPublicAttachment = Date.now();
    const view = await View.getByUUID(context, sharedViewUuid);

	logger.debug(`downloadPublicAttachment(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},columnId=${columnId},rowId=${rowId},urlOrPath=${urlOrPath}): view → ${view}`);
    if (!view) NcError.viewNotFound(sharedViewUuid);

    await view.getColumns(context);

    const isColumnVisible = view.columns.some(
      (c) => c.fk_column_id === columnId && c.show,
    );

    if (!isColumnVisible) {
      NcError.fieldNotFound(columnId);
    }

    const column = await Column.get(context, {
      colId: columnId,
    });

    if (!column) {
      NcError.fieldNotFound(columnId);
    }

    const record = await this.publicDatasService.dataRead(context, {
      sharedViewUuid,
      query: {
        fields: column.title,
      },
      rowId,
      password: req.headers?.['xc-password'] as string,
    });

	logger.debug(`downloadPublicAttachment(context=${context},req=${req},sharedViewUuid=${sharedViewUuid},columnId=${columnId},rowId=${rowId},urlOrPath=${urlOrPath}): record → ${record}`);
    if (!record) {
      NcError.recordNotFound(rowId);
    }

    return this.attachmentsService.getAttachmentFromRecord({
      record,
      column,
      urlOrPath,
    });
	logger.info(`downloadPublicAttachment(context=${context}, req=${req}, sharedViewUuid=${sharedViewUuid}, columnId=${columnId}, rowId=${rowId}, urlOrPath=${urlOrPath}): API call took ${Date.now() - _start_downloadPublicAttachment} ms`);
  }

  @Post(['/api/v2/public/shared-view/:sharedViewUuid/bulk/dataList'])
  async bulkDataList(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
  ) {
	logger.debug(`>>> Entering bulkDataList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    const response = await this.publicDatasService.bulkDataList(context, {
      query: req.query,
      password: req.headers?.['xc-password'] as string,
      sharedViewUuid,
      body: req.body,
    });

	logger.debug(`bulkDataList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid}): response → ${response}`);
	logger.debug(`<<< Exiting bulkDataList(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    return response;
  }

  @Post([
    '/api/v1/db/public/shared-view/:sharedViewUuid/bulk/aggregate',
    '/api/v2/public/shared-view/:sharedViewUuid/bulk/aggregate',
  ])
  async bulkDataAggregate(
    @TenantContext() context: NcContext,
    @Req() req: NcRequest,
    @Param('sharedViewUuid') sharedViewUuid: string,
  ) {
	logger.debug(`>>> Entering bulkDataAggregate(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    const response = await this.publicDatasService.bulkAggregate(context, {
      query: req.query,
      password: req.headers?.['xc-password'] as string,
      sharedViewUuid,
      body: req.body,
    });

	logger.debug(`bulkDataAggregate(context=${context},req=${req},sharedViewUuid=${sharedViewUuid}): response → ${response}`);
	logger.debug(`<<< Exiting bulkDataAggregate(context=${context},req=${req},sharedViewUuid=${sharedViewUuid})`);
    return response;
  }
}
