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
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  extractRolesObj,
  TableCreateV3Type,
  TableUpdateV3Type,
} from 'nocodb-sdk';
import { GlobalGuard } from '~/guards/global/global.guard';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { PagedResponseImpl } from '~/helpers/PagedResponse';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext } from '~/interface/config';
import { TablesV3Service } from '~/services/v3/tables-v3.service';
import { PREFIX_APIV3_METABASE } from '~/constants/controllers';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class TablesV3Controller {
  constructor(private readonly tablesV3Service: TablesV3Service) {}

  @Get(`${PREFIX_APIV3_METABASE}/tables`)
  @Acl('tableList')
  async tableList(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Param('sourceId') sourceId: string,
    @Query('includeM2M') includeM2M: string,
    @Request() req,
  ) {
	logger.debug(`>>> Entering tableList(context=${context},baseId=${baseId},sourceId=${sourceId},includeM2M=${includeM2M},req=${req})`);
    return new PagedResponseImpl(
      await this.tablesV3Service.getAccessibleTables(context, {
        baseId,
        sourceId,
        includeM2M: includeM2M === 'true',
        roles: extractRolesObj(req.user.base_roles),
        user: req.user,
        isPublicBase: (req.user as any)?.isPublicBase === true,
      }),
    );
  }

  @Post(`${PREFIX_APIV3_METABASE}/tables`)
  @HttpCode(200)
  @Acl('tableCreate')
  async tableCreate(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Param('sourceId') sourceId: string,
    @Body() body: TableCreateV3Type,
    @Request() req,
  ) {
	logger.debug(`>>> Entering tableCreate(context=${context},baseId=${baseId},sourceId=${sourceId},body=${body},req=${req})`);
    const result = await this.tablesV3Service.tableCreate(context, {
      baseId: baseId,
      sourceId: sourceId,
      table: body,
      user: req.user,
      req,
    });

	logger.debug(`tableCreate(context=${context},baseId=${baseId},sourceId=${sourceId},body=${body},req=${req}): result → ${result}`);
	logger.debug(`<<< Exiting tableCreate(context=${context},baseId=${baseId},sourceId=${sourceId},body=${body},req=${req})`);
    return result;
  }

  @Get(`${PREFIX_APIV3_METABASE}/tables/:tableId`)
  @Acl('tableGet')
  async tableGet(
    @TenantContext() context: NcContext,
    @Param('tableId') tableId: string,
    @Request() req,
  ) {
	logger.debug(`>>> Entering tableGet(context=${context},tableId=${tableId},req=${req})`);
    const table = await this.tablesV3Service.getTableWithAccessibleViews(
      context,
      {
        tableId,
        user: req.user,
      },
    );

	logger.debug(`tableGet(context=${context},tableId=${tableId},req=${req}): table → ${table}`);
	logger.debug(`<<< Exiting tableGet(context=${context},tableId=${tableId},req=${req})`);
    return table;
  }

  @Patch(`${PREFIX_APIV3_METABASE}/tables/:tableId`)
  @Acl('tableUpdate')
  async tableUpdate(
    @TenantContext() context: NcContext,
    @Param('tableId') tableId: string,
    @Body() body: TableUpdateV3Type,
    @Request() req,
  ) {
	logger.debug(`>>> Entering tableUpdate(context=${context},tableId=${tableId},body=${body},req=${req})`);
	logger.debug(`<<< Exiting tableUpdate(context=${context},tableId=${tableId},body=${body},req=${req})`);
    return await this.tablesV3Service.tableUpdate(context, {
      tableId: tableId,
      table: body,
      baseId: req.ncBaseId,
      user: req.user,
      req,
    });
  }

  @Delete(`${PREFIX_APIV3_METABASE}/tables/:tableId`)
  @Acl('tableDelete')
  async tableDelete(
    @TenantContext() context: NcContext,
    @Param('tableId') tableId: string,
    @Request() req,
  ) {
	logger.debug(`>>> Entering tableDelete(context=${context},tableId=${tableId},req=${req})`);
    const result = await this.tablesV3Service.tableDelete(context, {
      tableId,
      req,
    });

	logger.debug(`tableDelete(context=${context},tableId=${tableId},req=${req}): result → ${result}`);
	logger.debug(`<<< Exiting tableDelete(context=${context},tableId=${tableId},req=${req})`);
    return result;
  }
}
