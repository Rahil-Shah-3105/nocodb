import { Injectable, Logger } from '@nestjs/common';
import { AppEvents, ClientType } from 'nocodb-sdk';
import { IntegrationsType } from 'nocodb-sdk';
import type { IntegrationReqType } from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import { validatePayload } from '~/helpers';
import { Base, Integration, IntegrationLink } from '~/models';
import { NcBaseError, NcError } from '~/helpers/catchError';
import { Source } from '~/models';
import { CacheScope, MetaTable, RootScopes } from '~/utils/globals';
import Noco from '~/Noco';
import NocoCache from '~/cache/NocoCache';
import NcConnectionMgrv2 from '~/utils/common/NcConnectionMgrv2';
import { SourcesService } from '~/services/sources.service';
import { generateUniqueName } from '~/helpers/exportImportHelpers';
import { validateAndNormalizeSqliteConfig } from '~/helpers/validateSqliteFilename';
import { isPrivateIntegrationForbidden } from '~/helpers/integrationAccess';

@Injectable()
export class IntegrationsService {
  protected logger = new Logger(IntegrationsService.name);
  constructor(
    protected readonly appHooksService: AppHooksService,
    protected readonly sourcesService: SourcesService,
  ) {}

  async integrationGetWithConfig(
    context: NcContext,
    param: { integrationId: any; includeSources?: boolean },
  ) {
	logger.debug(`>>> Entering integrationGetWithConfig(context=${context},param=${param})`);
	const _start_integrationGetWithConfig = Date.now();
    const integration = await Integration.get(context, param.integrationId);

	logger.debug(`integrationGetWithConfig(context=${context},param=${param}): integration → ${integration}`);
    if (!integration) {
      NcError.get(context).integrationNotFound(param.integrationId);
    }

    integration.config = await integration.getConnectionConfig();

    if (param.includeSources) {
      await integration.getSources();
    }

	logger.info(`integrationGetWithConfig(context=${context}, param=${param}): API call took ${Date.now() - _start_integrationGetWithConfig} ms`);
	logger.debug(`<<< Exiting integrationGetWithConfig(context=${context},param=${param})`);
    return integration;
  }

  async integrationUpdate(
    context: NcContext,
    param: {
      integrationId: string;
      integration: IntegrationReqType;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering integrationUpdate(context=${context},param=${param})`);
    validatePayload(
      'swagger.json#/components/schemas/IntegrationReq',
      param.integration,
    );
	const _start_integrationUpdate = Date.now();
    const oldIntegration = await Integration.get(context, param.integrationId);
	logger.debug(`integrationUpdate(context=${context},param=${param}): oldIntegration → ${oldIntegration}`);

    const integrationBody = param.integration;
    integrationBody.title = integrationBody.title?.trim();

    validateAndNormalizeSqliteConfig(
      integrationBody?.config,
      integrationBody?.sub_type ?? oldIntegration?.sub_type,
    );

    const integration = await Integration.updateIntegration(
      context,
      param.integrationId,
      {
        ...integrationBody,
        id: param.integrationId,
      },
    );

    // update the cache for the sources which are using this integration
    await this.updateIntegrationSourceConfig({ integration });

    integration.config = undefined;

    this.appHooksService.emit(AppEvents.INTEGRATION_UPDATE, {
      integration,
      req: param.req,
      user: param.req?.user,
      oldIntegration,
      context: {
        ...context,
        base_id: null,
      },
    });

	logger.info(`integrationUpdate(context=${context}, param=${param}): API call took ${Date.now() - _start_integrationUpdate} ms`);
	logger.debug(`integrationUpdate(context=${context},param=${param}): integration.config → ${integration.config}`);
    return integration;
  }

  async integrationList(param: {
    req: NcRequest;
    includeDatabaseInfo: boolean;
    type?: IntegrationsType;
    limit?: number;
    offset?: number;
    query?: string;
  }) {
	logger.debug(`>>> Entering integrationList(param=${param})`);
    const integrations = await Integration.list({
      userId: param.req.user?.id,
      includeDatabaseInfo: param.includeDatabaseInfo,
      type: param.type,
      includeSourceCount: true,
      query: param.query,
    });

	logger.debug(`<<< Exiting integrationList(param=${param})`);
    return integrations;
  }

  async integrationDelete(
    context: Omit<NcContext, 'base_id'>,
    param: { integrationId: string; req: any; force: boolean },
  ) {
	logger.debug(`>>> Entering integrationDelete(context=${context},param=${param})`);
    const ncMeta = await Noco.ncMeta.startTransaction();
    try {
	logger.debug(`integrationDelete(context=${context},param=${param}): ncMeta → ${ncMeta}`);
      const integration = await Integration.get(
        context,
        param.integrationId,
        true,
        ncMeta,
      );

	const _startApi_integrationDelete = Date.now();
	logger.info(`integrationDelete(context=${context}, param=${param}): API call took ${Date.now() - _startApi_integrationDelete} ms`);
      if (!integration) {
        NcError.get(context).integrationNotFound(param.integrationId);
      }

      // get linked sources
      const sourceListQb = ncMeta
        .knex(MetaTable.SOURCES)
        .where({
          fk_integration_id: integration.id,
        })
        .where((qb) => {
          qb.where('deleted', false).orWhere('deleted', null);
        });

      if (integration.fk_workspace_id) {
        sourceListQb.where('fk_workspace_id', integration.fk_workspace_id);
      }

      const sources: Pick<Source, 'id' | 'base_id'>[] =
        await sourceListQb.select('id', 'base_id');

      if (sources.length > 0 && !param.force) {
        const bases = await Promise.all(
          sources.map(async (source) => {
            return await Base.get(
              {
                workspace_id: integration.fk_workspace_id,
                base_id: source.base_id,
              },
              source.base_id,
              ncMeta,
            );
          }),
        );

        NcError.get(context).integrationLinkedWithMultiple(bases, sources);
      }

      // Delete integration links
      await IntegrationLink.deleteByIntegration(
        { ...context, base_id: null },
        param.integrationId,
        ncMeta,
      );

      await integration.delete(ncMeta);
      this.appHooksService.emit(AppEvents.INTEGRATION_DELETE, {
        integration,
        req: param.req,
        user: param.req?.user,
        context: {
          ...context,
          base_id: null,
        },
      });

      await ncMeta.commit();
    } catch (e) {
      await ncMeta.rollback(e);
      if (e instanceof NcError || e instanceof NcBaseError) throw e;
      this.logger.error('Error deleting integeration', e);
      NcError.get(context).internalServerError('Error deleting integeration');
    }
	logger.info(`integrationDelete(context,param)=${context},${param}: database operation took ${Date.now() - startTime} ms`);

	logger.debug(`<<< Exiting integrationDelete(context=${context},param=${param})`);
    return true;
  }

  async integrationSoftDelete(
    context: Omit<NcContext, 'base_id'>,
    param: { integrationId: string; req: any },
  ) {
	logger.debug(`>>> Entering integrationSoftDelete(context=${context},param=${param})`);
    try {
      const integration = await Integration.get(context, param.integrationId);
	const _startApi_integrationSoftDelete = Date.now();
	logger.info(`integrationSoftDelete(context=${context}, param=${param}): API call took ${Date.now() - _startApi_integrationSoftDelete} ms`);
	logger.debug(`integrationSoftDelete(context=${context},param=${param}): integration → ${integration}`);
      if (!integration) {
        NcError.get(context).integrationNotFound(param.integrationId);
      }

      const ncMeta = await Noco.ncMeta.startTransaction();
	logger.debug(`integrationSoftDelete(context=${context},param=${param}): ncMeta → ${ncMeta}`);
      try {
        // get linked sources
        const sourceListQb = ncMeta
          .knex(MetaTable.SOURCES)
          .where({
            fk_integration_id: integration.id,
          })
          .where((qb) => {
            qb.where('deleted', false).orWhere('deleted', null);
          });

        if (integration.fk_workspace_id) {
          sourceListQb.where('fk_workspace_id', integration.fk_workspace_id);
        }

        const sources: Pick<Source, 'id' | 'base_id'>[] =
          await sourceListQb.select('id', 'base_id');

        for (const source of sources) {
          await this.sourcesService.baseSoftDelete(
            {
              workspace_id: integration.fk_workspace_id,
              base_id: source.base_id,
            },
            {
              sourceId: source.id,
            },
            ncMeta,
          );
        }

        // Delete integration links
        await IntegrationLink.deleteByIntegration(
          { ...context, base_id: null },
          param.integrationId,
          ncMeta,
        );

        await integration.softDelete(ncMeta);
        this.appHooksService.emit(AppEvents.INTEGRATION_DELETE, {
          integration,
          req: param.req,
          user: param.req?.user,
        });

        await ncMeta.commit();
      } catch (e) {
        await ncMeta.rollback(e);
        if (e instanceof NcError || e instanceof NcBaseError) throw e;
        this.logger.error('Error  deleting integeration', e);
        NcError.get(context).internalServerError('Error deleting integeration');
      }
    } catch (e) {
      if (e instanceof NcError || e instanceof NcBaseError) throw e;
      this.logger.error('Error  deleting integeration', e);
      NcError.get(context).internalServerError('Error deleting integeration');
    }
	logger.info(`integrationSoftDelete(context,param)=${context},${param}: database operation took ${Date.now() - startTime} ms`);

	logger.debug(`<<< Exiting integrationSoftDelete(context=${context},param=${param})`);
    return true;
  }

  async integrationCreate(
    context: NcContext,
    param: {
      workspaceId?: string;
      integration: IntegrationReqType;
      logger?: (message: string) => void;
      req: any;
    },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering integrationCreate(context=${context},param=${param},ncMeta=${ncMeta})`);
    validatePayload(
      'swagger.json#/components/schemas/IntegrationReq',
      param.integration,
    );
	const _start_integrationCreate = Date.now();

    let integrationBody;

    if (param.integration.copy_from_id) {
      integrationBody = await Integration.get(
        context,
        param.integration.copy_from_id,
        false,
        ncMeta,
      );

      if (!integrationBody?.id) {
        NcError.get(context).integrationNotFound(
          param.integration.copy_from_id,
        );
      }

      // A private integration's decrypted config may only be cloned by its
      // owner.
      if (
        isPrivateIntegrationForbidden(
          integrationBody.is_private,
          integrationBody.created_by,
          param.req.user?.id,
        )
      ) {
        NcError.get(context).integrationNotFound(
          param.integration.copy_from_id,
        );
      }

      integrationBody.config = await integrationBody.getConnectionConfig();
    } else {
      integrationBody = param.integration;
    }
    param.logger?.('Creating the integration');
    integrationBody.title = integrationBody.title?.trim();
    // SQLite connections are only offered on the free self-hosted edition
    // (CE + unlicensed On-Prem). Block on licensed On-Prem and Cloud, where
    // Noco.isEE() is true — mirrors the frontend isEEFeatureBlocked gating.
    if (integrationBody.sub_type === 'sqlite3' && Noco.isEE()) {
      NcError.get(context).badRequest(
        'SQLite connections are only available on the free self-hosted edition',
      );
    }
    validateAndNormalizeSqliteConfig(
      integrationBody.config,
      integrationBody.sub_type,
    );
    // for SQLite check for existing integration which refers to the same file
    if (integrationBody.sub_type === 'sqlite3') {
      // get all integrations of type sqlite3
      const integrations = await Integration.list(
        {
          userId: param.req.user?.id,
          includeDatabaseInfo: true,
          type: IntegrationsType.Database,
          sub_type: ClientType.SQLITE,
          includeSourceCount: false,
          query: '',
        },
        ncMeta,
      );

      if (integrations.list && integrations.list.length > 0) {
        for (const integration of integrations.list) {
          const config = integration.config as any;
          if (
            (config?.connection?.filename ||
              config?.connection?.connection?.filename) ===
            (integrationBody.config?.connection?.filename ||
              integrationBody.config?.connection?.connection?.filename)
          ) {
			logger.debug(`integrationCreate(context=${context},param=${param},ncMeta=${ncMeta}): config → ${config}`);
            NcError.get(context).badRequest(
              'Integration with same file already exists',
            );
          }
        }
      }
    }

    let uniqueTitle = '';
	logger.debug(`integrationCreate(context=${context},param=${param},ncMeta=${ncMeta}): uniqueTitle → ${uniqueTitle}`);

    if (param.integration.copy_from_id) {
      const integrations =
        (
          await Integration.list(
            {
              userId: param.req.user?.id,
              includeSourceCount: false,
              query: '',
            },
            ncMeta,
          )
        ).list || [];

      uniqueTitle = generateUniqueName(
        `${integrationBody.title} copy`,
        integrations.map((p) => p.title),
      );
    }

    const integration = await Integration.createIntegration(
      {
        ...integrationBody,
        ...(param.integration.copy_from_id ? { title: uniqueTitle } : {}),
        workspaceId: context.workspace_id,
        created_by: param.req.user.id,
      },
      ncMeta,
    );

    integration.config = undefined;

    this.appHooksService.emit(AppEvents.INTEGRATION_CREATE, {
      integration,
      req: param.req,
      user: param.req?.user,
      context: {
        ...context,
        base_id: null,
      },
    });

	logger.info(`integrationCreate(context=${context}, param=${param}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_integrationCreate} ms`);
	logger.debug(`<<< Exiting integrationCreate(context=${context},param=${param},ncMeta=${ncMeta})`);
    return integration;
  }

  async integrationStore(
    context: NcContext,
    integration: Integration,
    payload?:
      | {
          op: 'list';
          limit: number;
          offset: number;
        }
      | {
          op: 'get';
        }
      | {
          op: 'sum';
          fields: string[];
        },
  ) {
    if (payload.op === 'list') {
      return await integration.storeList(
        context,
        payload.limit,
        payload.offset,
      );
    } else if (payload.op === 'sum') {
      return await integration.storeSum(context, payload.fields);
    } else if (payload.op === 'get') {
	logger.debug(`<<< Exiting integrationStore(context=${context},integration=${integration},payload=${payload})`);
      return await integration.storeGetLatest(context);
    }
  }

  // function to update all the integration source config which are using this integration
  // we are overwriting the source config with the new integration config excluding database name and schema name
  protected async updateIntegrationSourceConfig(
    {
      integration,
    }: {
      integration: Integration;
    },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering updateIntegrationSourceConfig(ncMeta=${ncMeta})`);
    // get all the bases which are using this integration
    const sources = await ncMeta.metaList2(
      integration.fk_workspace_id,
      RootScopes.WORKSPACE,
      MetaTable.SOURCES,
      {
        condition: {
          fk_integration_id: integration.id,
        },
        xcCondition: {
          _or: [
            {
              deleted: {
                eq: false,
              },
            },
            {
              deleted: {
                eq: null,
              },
            },
          ],
        },
      },
    );

    // iterate and update the cache for the sources
    for (const sourceObj of sources) {
      const source = new Source(sourceObj);
	logger.debug(`updateIntegrationSourceConfig(ncMeta=${ncMeta}): source → ${source}`);

      // update the cache with the new config(encrypted)
      await NocoCache.update(
        {
          workspace_id: source.fk_workspace_id,
          base_id: source.base_id,
        },
        `${CacheScope.SOURCE}:${source.id}`,
        {
          integration_config: integration.config,
        },
      );

      // Destroy local connection + bump Redis version for cross-server invalidation
      await NcConnectionMgrv2.resetSource(source);
	logger.debug(`<<< Exiting updateIntegrationSourceConfig(ncMeta=${ncMeta})`);
    }
  }

  public async callIntegrationEndpoint(
    context: NcContext,
    params: {
      integrationId: string;
      endpoint: string;
      payload?: any;
    },
  ) {
	logger.debug(`>>> Entering callIntegrationEndpoint(context=${context},params=${params})`);
	const _start_callIntegrationEndpoint = Date.now();
    const integration = await Integration.get(context, params.integrationId);

	logger.debug(`callIntegrationEndpoint(context=${context},params=${params}): integration → ${integration}`);
    const integrationMeta = integration.getIntegrationMeta();
	logger.debug(`callIntegrationEndpoint(context=${context},params=${params}): integrationMeta → ${integrationMeta}`);

    const wrapper = integration.getIntegrationWrapper();
	logger.debug(`callIntegrationEndpoint(context=${context},params=${params}): wrapper → ${wrapper}`);

    if (!integrationMeta || !wrapper) {
      NcError.get(context).badRequest('Invalid integration');
    }

    if (
      !integrationMeta.expose?.includes(params.endpoint) ||
      !(params.endpoint in wrapper) ||
      typeof wrapper[params.endpoint] !== 'function'
    ) {
      NcError.get(context).genericNotFound('Endpoint', params.endpoint);
    }

	logger.info(`callIntegrationEndpoint(context=${context}, params=${params}): API call took ${Date.now() - _start_callIntegrationEndpoint} ms`);
	logger.debug(`<<< Exiting callIntegrationEndpoint(context=${context},params=${params})`);
    return wrapper[params.endpoint](params.payload);
  }
}
