import fs from 'fs';
import { promisify } from 'util';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ProjectRoles, validateAndExtractSSLProp } from 'nocodb-sdk';
import {
  ErrorReportReqType,
  getTestDatabaseName,
  IntegrationsType,
  OrgUserRoles,
} from 'nocodb-sdk';
import {
  hasSslFilePath,
  validateDbConnectionHost,
} from '~/helpers/validateDbConnectionHost';
import {
  SSL_FILE_PATH_TEST_MIN_RESPONSE_MS,
  withMinResponseTime,
} from '~/helpers/withMinResponseTime';
import { GlobalGuard } from '~/guards/global/global.guard';
import { UtilsService } from '~/services/utils.service';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { PublicApiLimiterGuard } from '~/guards/public-api-limiter.guard';
import { TelemetryService } from '~/services/telemetry.service';
import { NcRequest } from '~/interface/config';
import { Integration } from '~/models';
import { MetaTable, RootScopes } from '~/utils/globals';
import { NcError } from '~/helpers/catchError';
import { deepMerge, isEE } from '~/utils';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { DataApiLimiterGuard } from '~/guards/data-api-limiter.guard';

@Controller()
export class UtilsController {
  private version: string;

  constructor(
    protected readonly utilsService: UtilsService,
    protected readonly telemetryService: TelemetryService,
  ) {}

  @UseGuards(PublicApiLimiterGuard)
  @Get('/api/v1/version')
  async getVersion() {
	logger.debug('>>> Entering getVersion()');
    if (process.env.NC_CLOUD !== 'true') {
      return this.utilsService.versionInfo();
    }

    if (!this.version) {
      try {
        this.version = await promisify(fs.readFile)('./public/nc.txt', 'utf-8');
      } catch {
		logger.error('Exception in getVersion()');
        this.version = 'Not available';
      }
    }
    return this.version;
  }

  @UseGuards(MetaApiLimiterGuard, GlobalGuard)
  @Post(['/api/v1/db/meta/connection/test', '/api/v2/meta/connection/test'])
  @Acl('testConnection', {
    scope: 'org',
  })
  @HttpCode(200)
  async testConnection(@Body() body: any, @Req() req: NcRequest) {
	logger.debug(`>>> Entering testConnection(body=${body},req=${req})`);
    body.pool = {
      min: 0,
      max: 1,
    };

	logger.debug(`testConnection(body=${body},req=${req}): body.pool → ${body.pool}`);
    let config = { ...body };
	logger.debug(`testConnection(body=${body},req=${req}): config → ${config}`);

    if (body.fk_integration_id) {
      const integration = await Integration.get(
        {
          workspace_id: RootScopes.BYPASS,
        },
        body.fk_integration_id,
      );

	const _startApi_testConnection = Date.now();
	logger.info(`testConnection(body=${body}, req=${req}): API call took ${Date.now() - _startApi_testConnection} ms`);
      if (!integration || integration.type !== IntegrationsType.Database) {
        NcError.integrationNotFound(body.fk_integration_id);
      }

      // Integration must belong to the caller's current workspace.
      const callerWorkspaceId = (req as any).ncWorkspaceId;
      if (
        integration.fk_workspace_id &&
        callerWorkspaceId &&
        integration.fk_workspace_id !== callerWorkspaceId
      ) {
		logger.debug(`testConnection(body=${body},req=${req}): callerWorkspaceId → ${callerWorkspaceId}`);
        NcError.forbidden('Integration belongs to a different workspace');
      }

      if (integration.is_private && integration.created_by !== req.user.id) {
        NcError.forbidden('You do not have access to this integration');
      }

      if (!req.user.roles[OrgUserRoles.CREATOR]) {
        // Caller must hold owner/creator on a base inside the integration's
        // workspace, not just any workspace they belong to.
        const baseWithPermission = await Noco.ncMeta
          .knex(MetaTable.PROJECT_USERS)
          .innerJoin(
            MetaTable.PROJECT,
            `${MetaTable.PROJECT}.id`,
            `${MetaTable.PROJECT_USERS}.base_id`,
          )
          .where(`${MetaTable.PROJECT_USERS}.fk_user_id`, req.user.id)
          .where(
            `${MetaTable.PROJECT}.fk_workspace_id`,
            integration.fk_workspace_id,
          )
          .where((qb) => {
            qb.where(
              `${MetaTable.PROJECT_USERS}.roles`,
              ProjectRoles.OWNER,
            ).orWhere(`${MetaTable.PROJECT_USERS}.roles`, ProjectRoles.CREATOR);
          })
          .first();

        if (!baseWithPermission)
          NcError.forbidden('You do not have access to this integration');
      }

      config = await integration.getConfig();
      deepMerge(config, body);

      if (config?.connection?.database) {
        config.connection.database = getTestDatabaseName(config);
      }
    }
	logger.info(`testConnection(body,req)=${body},${req}: database operation took ${Date.now() - startTime} ms`);

    if (config.connection?.host) {
      await validateDbConnectionHost(config.connection.host);
    }

    if (config.connection?.ssl) {
      config.connection.ssl = validateAndExtractSSLProp(
        config.connection,
        config.sslUse,
        config.client,
      );
    }

    const runTest = () => this.utilsService.testConnection({ body: config });

    // Flatten the SSL file-path timing oracle: when the request reads a cert
    // from disk, pad the response to a common floor so file-existence can't be
    // inferred from response time. Plain connections are not penalised.
	logger.debug(`<<< Exiting testConnection(body=${body},req=${req})`);
    return hasSslFilePath(config.connection?.ssl)
      ? await withMinResponseTime(SSL_FILE_PATH_TEST_MIN_RESPONSE_MS, runTest)
      : await runTest();
  }

  @UseGuards(PublicApiLimiterGuard)
  @Get([
    '/api/v1/db/meta/nocodb/info',
    '/api/v2/meta/nocodb/info',
    '/api/v1/meta/nocodb/info',
  ])
  async appInfo(@Req() req: NcRequest) {
	logger.debug(`>>> Entering appInfo(req=${req})`);
	logger.debug(`<<< Exiting appInfo(req=${req})`);
    return await this.utilsService.appInfo({
      req: {
        ncSiteUrl: (req as any).ncSiteUrl,
      },
    });
  }

  @Get('/api/v1/health')
  async appHealth() {
	logger.debug('>>> Entering appHealth()');
	logger.debug('<<< Exiting appHealth()');
    return await this.utilsService.appHealth();
  }

  @UseGuards(DataApiLimiterGuard, GlobalGuard)
  @Post(['/api/v1/db/meta/axiosRequestMake', '/api/v2/meta/axiosRequestMake'])
  @Acl('fetchViaUrl')
  @HttpCode(200)
  async axiosRequestMake(@Body() body: any) {
	logger.debug(`>>> Entering axiosRequestMake(body=${body})`);
	logger.debug(`<<< Exiting axiosRequestMake(body=${body})`);
    return await this.utilsService.axiosRequestMake({ body });
  }

  @UseGuards(PublicApiLimiterGuard)
  @Post('/api/v1/url_to_config')
  @HttpCode(200)
  async urlToDbConfig(@Body() body: any) {
	logger.debug(`>>> Entering urlToDbConfig(body=${body})`);
	logger.debug(`<<< Exiting urlToDbConfig(body=${body})`);
    return await this.utilsService.urlToDbConfig({
      body,
    });
  }

  @UseGuards(PublicApiLimiterGuard)
  @Get('/api/v1/aggregated-meta-info')
  async aggregatedMetaInfo() {
	logger.debug('>>> Entering aggregatedMetaInfo()');
    // todo: refactor
	logger.debug('<<< Exiting aggregatedMetaInfo()');
    return (await this.utilsService.aggregatedMetaInfo()) as any;
  }

  @UseGuards(PublicApiLimiterGuard)
  @Get('/api/v2/feed')
  async feed(@Request() req: NcRequest) {
	logger.debug(`>>> Entering feed(req=${req})`);
	logger.debug(`<<< Exiting feed(req=${req})`);
    return await this.utilsService.feed(req);
  }

  @UseGuards(PublicApiLimiterGuard)
  @Get('/api/v2/cloud-features')
  async cloudFeatures(@Request() req: NcRequest) {
	logger.debug(`>>> Entering cloudFeatures(req=${req})`);
	logger.debug(`<<< Exiting cloudFeatures(req=${req})`);
    return await this.utilsService.cloudFeatures(req);
  }

  @UseGuards(PublicApiLimiterGuard)
  @Post('/api/v1/error-reporting')
  async reportErrors(@Req() req: NcRequest, @Body() body: ErrorReportReqType) {
	logger.debug(`>>> Entering reportErrors(req=${req},body=${body})`);
    if (
      `${process.env.NC_DISABLE_ERR_REPORTS}` === 'true' ||
      isEE ||
      process.env.NC_SENTRY_DSN
    ) {
	logger.debug(`<<< Exiting reportErrors(req=${req},body=${body})`);
      return {};
    }

    return (await this.utilsService.reportErrors({
      req,
      body,
    })) as any;
  }
}
