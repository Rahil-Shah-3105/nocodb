import {
  Controller,
  Get,
  Param,
  Request,
  Response,
  UseGuards,
} from '@nestjs/common';
import getSwaggerHtml from './template/swaggerHtml';
import getRedocHtml from './template/redocHtml';
import { GlobalGuard } from '~/guards/global/global.guard';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { ApiDocsService } from '~/services/api-docs/api-docs.service';
import { PublicApiLimiterGuard } from '~/guards/public-api-limiter.guard';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { TenantContext } from '~/decorators/tenant-context.decorator';
import { NcContext } from '~/interface/config';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { ncSiteUrl } from '~/utils/envs';

@Controller()
export class ApiDocsController {
  constructor(private readonly apiDocsService: ApiDocsService) {}

  @Get(['/api/v1/db/meta/projects/:baseId/swagger.json'])
  @UseGuards(MetaApiLimiterGuard, GlobalGuard)
  @Acl('swaggerJson')
  async swaggerJson(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Request() req,
  ) {
	logger.debug(`>>> Entering swaggerJson(context=${context},baseId=${baseId},req=${req})`);
    const swagger = await this.apiDocsService.swaggerJson(context, {
      baseId: baseId,
      siteUrl: req.ncSiteUrl,
      req,
    });

	logger.debug(`swaggerJson(context=${context},baseId=${baseId},req=${req}): swagger → ${swagger}`);
	logger.debug(`<<< Exiting swaggerJson(context=${context},baseId=${baseId},req=${req})`);
    return swagger;
  }

  @Get(['/api/v2/meta/bases/:baseId/swagger.json'])
  @UseGuards(MetaApiLimiterGuard, GlobalGuard)
  @Acl('swaggerJson')
  async swaggerJsonV2(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Request() req,
  ) {
	logger.debug(`>>> Entering swaggerJsonV2(context=${context},baseId=${baseId},req=${req})`);
    const swagger = await this.apiDocsService.swaggerJsonV2(context, {
      baseId: baseId,
      siteUrl: req.ncSiteUrl,
      req,
    });

	logger.debug(`swaggerJsonV2(context=${context},baseId=${baseId},req=${req}): swagger → ${swagger}`);
	logger.debug(`<<< Exiting swaggerJsonV2(context=${context},baseId=${baseId},req=${req})`);
    return swagger;
  }

  @Get(['/api/v1/db/meta/projects/:baseId/swagger'])
  @UseGuards(PublicApiLimiterGuard)
  swaggerHtml(@Param('baseId') baseId: string, @Response() res) {
	logger.debug(`>>> Entering swaggerHtml(baseId=${baseId},res=${res})`);
    res.send(
      getSwaggerHtml({
        ncSiteUrl: ncSiteUrl || '',
        dashboardPath: Noco.getConfig().dashboardPath || '',
      }),
    );
	logger.debug(`<<< Exiting swaggerHtml(baseId=${baseId},res=${res})`);
  }

  @UseGuards(PublicApiLimiterGuard)
  @Get(['/api/v1/db/meta/projects/:baseId/redoc'])
  redocHtml(@Param('baseId') baseId: string, @Response() res) {
	logger.debug(`>>> Entering redocHtml(baseId=${baseId},res=${res})`);
    res.send(
      getRedocHtml({
        ncSiteUrl: ncSiteUrl || '',
        dashboardPath: Noco.getConfig().dashboardPath || '',
      }),
    );
	logger.debug(`<<< Exiting redocHtml(baseId=${baseId},res=${res})`);
  }

  @Get(['/api/v2/meta/bases/:baseId/swagger'])
  @UseGuards(PublicApiLimiterGuard)
  swaggerHtmlV2(@Param('baseId') baseId: string, @Response() res) {
	logger.debug(`>>> Entering swaggerHtmlV2(baseId=${baseId},res=${res})`);
    res.send(
      getSwaggerHtml({
        ncSiteUrl: ncSiteUrl || '',
        dashboardPath: Noco.getConfig().dashboardPath || '',
      }),
    );
	logger.debug(`<<< Exiting swaggerHtmlV2(baseId=${baseId},res=${res})`);
  }

  @UseGuards(PublicApiLimiterGuard)
  @Get(['/api/v2/meta/bases/:baseId/redoc'])
  redocHtmlV2(@Param('baseId') baseId: string, @Response() res) {
	logger.debug(`>>> Entering redocHtmlV2(baseId=${baseId},res=${res})`);
    res.send(
      getRedocHtml({
        ncSiteUrl: ncSiteUrl || '',
        dashboardPath: Noco.getConfig().dashboardPath || '',
      }),
    );
	logger.debug(`<<< Exiting redocHtmlV2(baseId=${baseId},res=${res})`);
  }

  @Get(['/api/v3/meta/bases/:baseId/swagger.json'])
  @UseGuards(MetaApiLimiterGuard, GlobalGuard)
  @Acl('swaggerJson')
  async swaggerJsonV3(
    @TenantContext() context: NcContext,
    @Param('baseId') baseId: string,
    @Request() req,
  ) {
	logger.debug(`>>> Entering swaggerJsonV3(context=${context},baseId=${baseId},req=${req})`);
    const swagger = await this.apiDocsService.swaggerJsonV3(context, {
      baseId: baseId,
      siteUrl: req.ncSiteUrl,
      req,
    });

	logger.debug(`swaggerJsonV3(context=${context},baseId=${baseId},req=${req}): swagger → ${swagger}`);
	logger.debug(`<<< Exiting swaggerJsonV3(context=${context},baseId=${baseId},req=${req})`);
    return swagger;
  }

  @Get(['/api/v3/meta/bases/:baseId/swagger'])
  @UseGuards(PublicApiLimiterGuard)
  swaggerHtmlV3(@Param('baseId') baseId: string, @Response() res) {
	logger.debug(`>>> Entering swaggerHtmlV3(baseId=${baseId},res=${res})`);
    res.send(
      getSwaggerHtml({
        ncSiteUrl: ncSiteUrl || '',
        dashboardPath: Noco.getConfig().dashboardPath || '',
      }),
    );
	logger.debug(`<<< Exiting swaggerHtmlV3(baseId=${baseId},res=${res})`);
  }

  @UseGuards(PublicApiLimiterGuard)
  @Get(['/api/v3/meta/bases/:baseId/redoc'])
  redocHtmlV3(@Param('baseId') baseId: string, @Response() res) {
	logger.debug(`>>> Entering redocHtmlV3(baseId=${baseId},res=${res})`);
    res.send(
      getRedocHtml({
        ncSiteUrl: ncSiteUrl || '',
        dashboardPath: Noco.getConfig().dashboardPath || '',
      }),
    );
	logger.debug(`<<< Exiting redocHtmlV3(baseId=${baseId},res=${res})`);
  }
}
