const logger = new Logger('CacheMgr');
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { GlobalGuard } from '~/guards/global/global.guard';
import { PagedResponseImpl } from '~/helpers/PagedResponse';
import { PluginsService } from '~/services/plugins.service';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { NcRequest } from '~/interface/config';

// todo: move to a interceptor
// const blockInCloudMw = (_req, res, next) => {
logger.debug(`>>> Entering blockInCloudMw(_req=${_req},res=${res},next=${next})`);
//   if (process.env.NC_CLOUD === 'true') {
//     res.status(403).send('Not allowed');
//   } else next();
// };

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class PluginsController {
  constructor(private readonly pluginsService: PluginsService) {}

  @Get(['/api/v1/db/meta/plugins', '/api/v2/meta/plugins'])
  @Acl('pluginList', {
    scope: 'org',
  })
  async pluginList() {
	logger.debug('>>> Entering pluginList()');
	logger.debug('<<< Exiting pluginList()');
    return new PagedResponseImpl(await this.pluginsService.pluginList());
  }

  @Get(['/api/v1/db/meta/plugins/webhook', '/api/v2/meta/plugins/webhook'])
  @Acl('webhookPluginList', {
    scope: 'workspace',
  })
  async webhookPluginList() {
	logger.debug('>>> Entering webhookPluginList()');
	logger.debug('<<< Exiting webhookPluginList()');
    return new PagedResponseImpl(await this.pluginsService.webhookPluginList());
  }

  @Post(['/api/v1/db/meta/plugins/test', '/api/v2/meta/plugins/test'])
  @HttpCode(200)
  @Acl('pluginTest', {
    scope: 'org',
  })
  async pluginTest(@Body() body: any, @Req() req: NcRequest) {
	logger.debug(`>>> Entering pluginTest(body=${body},req=${req})`);
	logger.debug(`<<< Exiting pluginTest(body=${body},req=${req})`);
    return await this.pluginsService.pluginTest({ body: body, req });
  }

  @Get(['/api/v1/db/meta/plugins/:pluginId', '/api/v2/meta/plugins/:pluginId'])
  @Acl('pluginRead', {
    scope: 'org',
  })
  async pluginRead(@Param('pluginId') pluginId: string) {
	logger.debug(`>>> Entering pluginRead(pluginId=${pluginId})`);
	logger.debug(`<<< Exiting pluginRead(pluginId=${pluginId})`);
    return await this.pluginsService.pluginRead({ pluginId: pluginId });
  }

  @Patch([
    '/api/v1/db/meta/plugins/:pluginId',
    '/api/v2/meta/plugins/:pluginId',
  ])
  @Acl('pluginUpdate', {
    scope: 'org',
  })
  async pluginUpdate(
    @Body() body: any,
    @Param('pluginId') pluginId: string,
    @Req() req: NcRequest,
  ) {
	logger.debug(`>>> Entering pluginUpdate(body=${body},pluginId=${pluginId},req=${req})`);
    const plugin = await this.pluginsService.pluginUpdate({
      pluginId: pluginId,
      plugin: body,
      req,
    });
	logger.debug(`pluginUpdate(body=${body},pluginId=${pluginId},req=${req}): plugin → ${plugin}`);
	logger.debug(`<<< Exiting pluginUpdate(body=${body},pluginId=${pluginId},req=${req})`);
    return plugin;
  }

  @Get([
    '/api/v1/db/meta/plugins/:pluginId/status',
    '/api/v2/meta/plugins/:pluginId/status',
  ])
  @Acl('isPluginActive', {
    scope: 'org',
  })
  async isPluginActive(@Param('pluginId') pluginId: string) {
	logger.debug(`>>> Entering isPluginActive(pluginId=${pluginId})`);
	logger.debug(`<<< Exiting isPluginActive(pluginId=${pluginId})`);
    return await this.pluginsService.isPluginActive({
      pluginId,
    });
  }
}
