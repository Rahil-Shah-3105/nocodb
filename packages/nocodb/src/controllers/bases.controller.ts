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
import isDocker from 'is-docker';
import { ProjectReqType } from 'nocodb-sdk';
import type { BaseType } from 'nocodb-sdk';
import { GlobalGuard } from '~/guards/global/global.guard';
import { PagedResponseImpl } from '~/helpers/PagedResponse';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { packageVersion } from '~/utils/packageVersion';
import { BasesService } from '~/services/bases.service';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { Filter } from '~/models';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';

@UseGuards(MetaApiLimiterGuard, GlobalGuard)
@Controller()
export class BasesController {
  constructor(protected readonly projectsService: BasesService) {}

  @Acl('baseList', {
    scope: 'workspace',
  })
  @Get(['/api/v1/db/meta/projects/', '/api/v2/meta/bases/'])
  async list(
    @TenantContext() context: NcContext,
    @Query() queryParams: Record<string, any>,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering list(context=${context},queryParams=${queryParams},req=${req})`);
    const bases = await this.projectsService.baseList(context, {
      user: req.user,
      query: queryParams,
      req,
    });
    return new PagedResponseImpl(bases as BaseType[], {
      count: bases.length,
      limit: bases.length,
    });
  }

  @Acl('baseInfoGet')
  @Get([
    '/api/v1/db/meta/projects/:baseId/info',
    '/api/v2/meta/bases/:baseId/info',
  ])
  async baseInfoGet() {
	logger.debug('>>> Entering baseInfoGet()');
	logger.debug('<<< Exiting baseInfoGet()');
    return {
      Node: process.version,
      Arch: process.arch,
      Platform: process.platform,
      Docker: isDocker(),
      RootDB: Noco.getConfig()?.meta?.db?.client,
      PackageVersion: packageVersion,
    };
  }

  @Acl('baseGet')
  @Get(['/api/v1/db/meta/projects/:baseId', '/api/v2/meta/bases/:baseId'])
  async baseGet(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
  ) {
	logger.debug(`>>> Entering baseGet(context=${context},baseId=${baseId})`);
    const base = await this.projectsService.getProjectWithInfo(context, {
      baseId: baseId,
      includeConfig: false,
    });

	logger.debug(`baseGet(context=${context},baseId=${baseId}): base → ${base}`);
    // Returns a copy — the original still carries the password.
	logger.debug(`<<< Exiting baseGet(context=${context},baseId=${baseId})`);
    return this.projectsService.sanitizeProject(base);
  }

  @Acl('baseUpdate')
  @Patch(['/api/v1/db/meta/projects/:baseId', '/api/v2/meta/bases/:baseId'])
  async baseUpdate(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Body() body: Record<string, any>,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering baseUpdate(context=${context},baseId=${baseId},body=${body},req=${req})`);
    const base = await this.projectsService.baseUpdate(context, {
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
  @Delete(['/api/v1/db/meta/projects/:baseId', '/api/v2/meta/bases/:baseId'])
  async baseDelete(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering baseDelete(context=${context},baseId=${baseId},req=${req})`);
    const deleted = await this.projectsService.baseSoftDelete(context, {
      baseId,
      user: req.user,
      req,
    });

	logger.debug(`baseDelete(context=${context},baseId=${baseId},req=${req}): deleted → ${deleted}`);
	logger.debug(`<<< Exiting baseDelete(context=${context},baseId=${baseId},req=${req})`);
    return deleted;
  }

  @Acl('baseCreate', {
    scope: 'workspace',
  })
  @Post(['/api/v1/db/meta/projects', '/api/v2/meta/bases'])
  @HttpCode(200)
  async baseCreate(
    @TenantContext() context: NcContext,
    @Body() baseBody: ProjectReqType,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering baseCreate(context=${context},baseBody=${baseBody},req=${req})`);
    const base = await this.projectsService.baseCreate({
      base: baseBody,
      req,
      user: req['user'],
    });

	logger.debug(`baseCreate(context=${context},baseBody=${baseBody},req=${req}): base → ${base}`);
	logger.debug(`<<< Exiting baseCreate(context=${context},baseBody=${baseBody},req=${req})`);
    return base;
  }

  @Acl('hasEmptyOrNullFilters')
  @Get([
    '/api/v1/db/meta/projects/:baseId/has-empty-or-null-filters',
    '/api/v2/meta/bases/:baseId/has-empty-or-null-filters',
  ])
  async hasEmptyOrNullFilters(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
  ) {
	logger.debug(`>>> Entering hasEmptyOrNullFilters(context=${context},baseId=${baseId})`);
	logger.debug(`<<< Exiting hasEmptyOrNullFilters(context=${context},baseId=${baseId})`);
    return await Filter.hasEmptyOrNullFilters(context, baseId);
  }
}
