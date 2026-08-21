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
  UseGuards,
} from '@nestjs/common';
import { BaseCreateV3Type, BaseUpdateV3Type } from 'nocodb-sdk';
import { GlobalGuard } from '~/guards/global/global.guard';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';
import { BasesV3Service } from '~/services/v3/bases-v3.service';
import { isEE } from '~/utils';

// decide scope based on whether it's EE or CE
const BASE_SCOPE = isEE ? 'workspace' : 'org';

@UseGuards(MetaApiLimiterGuard, GlobalGuard)
@Controller()
export class BasesV3Controller {
  constructor(protected readonly baseV3Service: BasesV3Service) {}

  // decide permission name based on whether it's EE or CE
  @Acl(isEE ? 'workspaceBaseList' : 'baseList', {
    scope: BASE_SCOPE,
  })
  @Get('/api/v3/meta/workspaces/:workspaceId/bases')
  async list(
    @TenantContext() context: NcContext,
    @Query() queryParams: Record<string, any>,
    @Req() req: NcRequest,
    @Param('workspaceId') workspaceId: string,
  ) {
	logger.debug(`>>> Entering list(context=${context},queryParams=${queryParams},req=${req},workspaceId=${workspaceId})`);
    const bases = await this.baseV3Service.baseList(context, {
      user: req.user,
      query: queryParams,
      workspaceId,
      req,
    });
	logger.debug(`list(context=${context},queryParams=${queryParams},req=${req},workspaceId=${workspaceId}): bases → ${bases}`);
    return { list: bases };
  }

  @Acl('baseGet')
  @Get('/api/v3/meta/bases/:baseId')
  async baseGet(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Query('include') qsInclude?: string[],
  ) {
	logger.debug(`>>> Entering baseGet(context=${context},baseId=${baseId},qsInclude=${qsInclude})`);
    const base = await this.baseV3Service.getProjectWithInfo(context, {
      baseId: baseId,
      qsInclude,
      includeConfig: false,
    });

	logger.debug(`baseGet(context=${context},baseId=${baseId},qsInclude=${qsInclude}): base → ${base}`);
	logger.debug(`<<< Exiting baseGet(context=${context},baseId=${baseId},qsInclude=${qsInclude})`);
    return base;
  }

  @Acl('baseUpdate')
  @Patch('/api/v3/meta/bases/:baseId')
  async baseUpdate(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Body() body: BaseUpdateV3Type,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering baseUpdate(context=${context},baseId=${baseId},body=${body},req=${req})`);
    const base = await this.baseV3Service.baseUpdate(context, {
      baseId,
      base: body,
      user: req.user,
      req,
    });

	logger.debug(`baseUpdate(context=${context},baseId=${baseId},body=${body},req=${req}): base → ${base}`);
	logger.debug(`<<< Exiting baseUpdate(context=${context},baseId=${baseId},body=${body},req=${req})`);
    return base;
  }

  @Acl('baseDelete')
  @Delete('/api/v3/meta/bases/:baseId')
  async baseDelete(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering baseDelete(context=${context},baseId=${baseId},req=${req})`);
    const deleted = await this.baseV3Service.baseSoftDelete(context, {
      baseId,
      user: req.user,
      req,
    });

	logger.debug(`baseDelete(context=${context},baseId=${baseId},req=${req}): deleted → ${deleted}`);
	logger.debug(`<<< Exiting baseDelete(context=${context},baseId=${baseId},req=${req})`);
    return deleted;
  }

  @Acl('baseCreate', {
    scope: BASE_SCOPE,
  })
  @HttpCode(200)
  @Post('/api/v3/meta/workspaces/:workspaceId/bases')
  async baseCreate(
    @TenantContext() context: NcContext,
    @Body() baseBody: BaseCreateV3Type,
    @Req() req: NcRequest,
    @Param('workspaceId') workspaceId: string,
  ) {
	logger.debug(`>>> Entering baseCreate(context=${context},baseBody=${baseBody},req=${req},workspaceId=${workspaceId})`);
    const base = await this.baseV3Service.baseCreate({
      base: baseBody,
      req,
      user: req['user'],
      workspaceId,
    });

	logger.debug(`baseCreate(context=${context},baseBody=${baseBody},req=${req},workspaceId=${workspaceId}): base → ${base}`);
	logger.debug(`<<< Exiting baseCreate(context=${context},baseBody=${baseBody},req=${req},workspaceId=${workspaceId})`);
    return base;
  }
}
