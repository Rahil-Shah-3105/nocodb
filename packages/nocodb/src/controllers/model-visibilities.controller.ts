const logger = new Logger('CacheMgr');
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { GlobalGuard } from '~/guards/global/global.guard';
import { ModelVisibilitiesService } from '~/services/model-visibilities.service';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class ModelVisibilitiesController {
  constructor(
    private readonly modelVisibilitiesService: ModelVisibilitiesService,
  ) {}

  @Post([
    '/api/v1/db/meta/projects/:baseId/visibility-rules',
    '/api/v2/meta/bases/:baseId/visibility-rules',
  ])
  @HttpCode(200)
  @Acl('modelVisibilitySet')
  async xcVisibilityMetaSetAll(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Body() body: any,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering xcVisibilityMetaSetAll(context=${context},baseId=${baseId},body=${body},req=${req})`);
    await this.modelVisibilitiesService.xcVisibilityMetaSetAll(context, {
      visibilityRule: body,
      baseId,
      req,
    });

	logger.debug(`<<< Exiting xcVisibilityMetaSetAll(context=${context},baseId=${baseId},body=${body},req=${req})`);
    return { msg: 'UI ACL has been created successfully' };
  }

  @Get([
    '/api/v1/db/meta/projects/:baseId/visibility-rules',
    '/api/v2/meta/bases/:baseId/visibility-rules',
  ])
  @Acl('modelVisibilityList')
  async modelVisibilityList(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Query('includeM2M') includeM2M: boolean | string,
  ) {
	logger.debug(`>>> Entering modelVisibilityList(context=${context},baseId=${baseId},includeM2M=${includeM2M})`);
	logger.debug(`<<< Exiting modelVisibilityList(context=${context},baseId=${baseId},includeM2M=${includeM2M})`);
    return await this.modelVisibilitiesService.xcVisibilityMetaGet(context, {
      baseId,
      includeM2M: includeM2M === true || includeM2M === 'true',
    });
  }
}
