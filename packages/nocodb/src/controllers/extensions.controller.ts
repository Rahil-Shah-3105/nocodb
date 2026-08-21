import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { ExtensionReqType } from 'nocodb-sdk';
const logger = new Logger('CacheMgr');
import { GlobalGuard } from '~/guards/global/global.guard';
import { ExtensionsService } from '~/services/extensions.service';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { PagedResponseImpl } from '~/helpers/PagedResponse';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext, NcRequest } from '~/interface/config';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class ExtensionsController {
  constructor(private readonly extensionsService: ExtensionsService) {}

  @Get(['/api/v2/extensions/:baseId'])
  @Acl('extensionList')
  async extensionList(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Req() _req: NcRequest,
  ) {
	logger.debug(`>>> Entering extensionList(context=${context},baseId=${baseId},_req=${_req})`);
	logger.debug(`<<< Exiting extensionList(context=${context},baseId=${baseId},_req=${_req})`);
    return new PagedResponseImpl(
      await this.extensionsService.extensionList(context, { baseId }),
    );
  }

  @Post(['/api/v2/extensions/:baseId'])
  @Acl('extensionCreate')
  async extensionCreate(
    @TenantContext() context: NcContext,
    @Param('baseId') _baseId: string,
    @Body() body: Partial<ExtensionReqType>,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering extensionCreate(context=${context},_baseId=${_baseId},body=${body},req=${req})`);
	logger.debug(`<<< Exiting extensionCreate(context=${context},_baseId=${_baseId},body=${body},req=${req})`);
    return await this.extensionsService.extensionCreate(context, {
      extension: body,
      req,
    });
  }

  @Get(['/api/v2/extensions/:extensionId'])
  @Acl('extensionRead')
  async extensionRead(
    @TenantContext() context: NcContext,
    @Param('extensionId') extensionId: string,
  ) {
	logger.debug(`>>> Entering extensionRead(context=${context},extensionId=${extensionId})`);
	logger.debug(`<<< Exiting extensionRead(context=${context},extensionId=${extensionId})`);
    return await this.extensionsService.extensionRead(context, { extensionId });
  }

  @Patch(['/api/v2/extensions/:extensionId'])
  @Acl('extensionUpdate')
  async extensionUpdate(
    @TenantContext() context: NcContext,
    @Param('extensionId') extensionId: string,
    @Body() body: Partial<ExtensionReqType>,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering extensionUpdate(context=${context},extensionId=${extensionId},body=${body},req=${req})`);
	logger.debug(`<<< Exiting extensionUpdate(context=${context},extensionId=${extensionId},body=${body},req=${req})`);
    return await this.extensionsService.extensionUpdate(context, {
      extensionId,
      extension: body,
      req,
    });
  }

  @Delete(['/api/v2/extensions/:extensionId'])
  @Acl('extensionDelete')
  async extensionDelete(
    @TenantContext() context: NcContext,
    @Param('extensionId') extensionId: string,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering extensionDelete(context=${context},extensionId=${extensionId},req=${req})`);
	logger.debug(`<<< Exiting extensionDelete(context=${context},extensionId=${extensionId},req=${req})`);
    return await this.extensionsService.extensionDelete(context, {
      extensionId,
      req,
    });
  }
}
