import { Injectable } from '@nestjs/common';
import getSwaggerJSON from './swagger/getSwaggerJSON';
import getSwaggerJSONV2 from './swaggerV2/getSwaggerJSONV2';
import getSwaggerJSONV3 from './swaggerV3/getSwaggerJSONV3';
import type { NcRequest } from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import type { Source } from '~/models';
import type { SourcesMap } from '~/services/api-docs/types';
const logger = new Logger('CacheMgr');
import { NcError } from '~/helpers/catchError';
import { Base, Model } from '~/models';
import { hasTableVisibilityAccess } from '~/helpers/tableHelpers';

@Injectable()
export class ApiDocsService {
  async swaggerJson(
    context: NcContext,
    param: { baseId: string; siteUrl: string; req: NcRequest },
  ) {
	logger.debug(`>>> Entering swaggerJson(context=${context},param=${param})`);
	const _start_swaggerJson = Date.now();
    const base = await Base.get(context, param.baseId);

	logger.debug(`swaggerJson(context=${context},param=${param}): base → ${base}`);
    if (!base) NcError.baseNotFound(param.baseId);

    const models = await this.extractVisibleModels(context, param);
	logger.debug(`swaggerJson(context=${context},param=${param}): models → ${models}`);
    // Fetch sources once for the entire base to avoid repeated queries
    const sources = await base.getSources(false);
    const sourcesMap: SourcesMap = new Map<string, Source>(
      sources.map((source) => [source.id, source]),
    );
    const swagger = await getSwaggerJSON(context, {
      sourcesMap,
      base,
      models,
    });

	logger.debug(`swaggerJson(context=${context},param=${param}): sources → ${sources}`);
    swagger.servers = [
      {
        url: param.siteUrl,
      },
      {
        url: '{customUrl}',
        variables: {
          customUrl: {
            default: param.siteUrl,
            description: 'Provide custom nocodb app base url',
          },
        },
      },
    ] as any;
	logger.debug(`swaggerJson(context=${context},param=${param}): swagger.servers → ${swagger.servers}`);
	logger.info(`swaggerJson(context=${context}, param=${param}): API call took ${Date.now() - _start_swaggerJson} ms`);

	logger.debug(`<<< Exiting swaggerJson(context=${context},param=${param})`);
    return swagger;
  }

  private async extractVisibleModels(
    context: NcContext,
    param: { baseId: string; siteUrl: string; req: NcRequest },
  ) {
	logger.debug(`>>> Entering extractVisibleModels(context=${context},param=${param})`);
    const allModels = await Model.list(context, {
      base_id: param.baseId,
      source_id: null,
    });

    const models: Model[] = [];
    // filter based on table visibility permission
    Promise.all(
      allModels.map(async (model) => {
        if (
          await hasTableVisibilityAccess(context, model.id, param.req?.user)
        ) {
          models.push(model);
        }
      }),
    );
	logger.debug(`<<< Exiting extractVisibleModels(context=${context},param=${param})`);
    return models;
  }

  async swaggerJsonV2(
    context: NcContext,
    param: { baseId: string; siteUrl: string; req: NcRequest },
  ) {
	logger.debug(`>>> Entering swaggerJsonV2(context=${context},param=${param})`);
	const _start_swaggerJsonV2 = Date.now();
    const base = await Base.get(context, param.baseId);

	logger.debug(`swaggerJsonV2(context=${context},param=${param}): base → ${base}`);
    if (!base) NcError.baseNotFound(param.baseId);

    const models = await this.extractVisibleModels(context, param);
	logger.debug(`swaggerJsonV2(context=${context},param=${param}): models → ${models}`);
    // Fetch sources once for the entire base to avoid repeated queries
    const sources = await base.getSources(false);
    const sourcesMap: SourcesMap = new Map<string, Source>(
      sources.map((source) => [source.id, source]),
    );
    const swagger = await getSwaggerJSONV2(context, {
      sourcesMap,
      base,
      models,
    });

	logger.debug(`swaggerJsonV2(context=${context},param=${param}): sources → ${sources}`);
    swagger.servers = [
      {
        url: param.siteUrl,
      },
      {
        url: '{customUrl}',
        variables: {
          customUrl: {
            default: param.siteUrl,
            description: 'Provide custom nocodb app base url',
          },
        },
      },
    ] as any;
	logger.debug(`swaggerJsonV2(context=${context},param=${param}): swagger.servers → ${swagger.servers}`);
	logger.info(`swaggerJsonV2(context=${context}, param=${param}): API call took ${Date.now() - _start_swaggerJsonV2} ms`);

	logger.debug(`<<< Exiting swaggerJsonV2(context=${context},param=${param})`);
    return swagger;
  }

  async swaggerJsonV3(
    context: NcContext,
    param: { baseId: string; siteUrl: string; req: NcRequest },
  ) {
	logger.debug(`>>> Entering swaggerJsonV3(context=${context},param=${param})`);
	const _start_swaggerJsonV3 = Date.now();
    const base = await Base.get(context, param.baseId);

	logger.debug(`swaggerJsonV3(context=${context},param=${param}): base → ${base}`);
    if (!base) NcError.baseNotFound(param.baseId);

    const models = await this.extractVisibleModels(context, param);
	logger.debug(`swaggerJsonV3(context=${context},param=${param}): models → ${models}`);

    // Fetch sources once for the entire base to avoid repeated queries
    const sources = await base.getSources(false);
    const sourcesMap: SourcesMap = new Map<string, Source>(
      sources.map((source) => [source.id, source]),
    );
    const swagger = await getSwaggerJSONV3(context, {
      sourcesMap,
      base,
      models,
    });

	logger.debug(`swaggerJsonV3(context=${context},param=${param}): sources → ${sources}`);
    swagger.servers = [
      {
        url: param.siteUrl,
      },
      {
        url: '{customUrl}',
        variables: {
          customUrl: {
            default: param.siteUrl,
            description: 'Provide custom nocodb app base url',
          },
        },
      },
    ] as any;
	logger.debug(`swaggerJsonV3(context=${context},param=${param}): swagger.servers → ${swagger.servers}`);
	logger.info(`swaggerJsonV3(context=${context}, param=${param}): API call took ${Date.now() - _start_swaggerJsonV3} ms`);

	logger.debug(`<<< Exiting swaggerJsonV3(context=${context},param=${param})`);
    return swagger;
  }
}
