import { Injectable } from '@nestjs/common';
import type {
  HookReqType,
  HookV3CreateV3Type,
  HookV3UpdateV3Type,
} from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
const logger = new Logger('CacheMgr');
import { Hook } from '~/models';
import { validatePayload } from '~/helpers';
import { HooksService } from '~/services/hooks.service';
import { builderGenerator } from '~/utils/api-v3-data-transformation.builder';

// Internal event → user-facing event
const eventToV3: Record<string, string> = {
  after: 'record',
};

// User-facing event → internal event
const eventFromV3: Record<string, string> = {
  record: 'after',
};

@Injectable()
export class HooksV3Service {
  // Response builder: transforms internal Hook model to V3 API response format
  protected builder = builderGenerator<Hook>({
    allowed: [
      'id',
      'fk_model_id',
      'title',
      'description',
      'event',
      'operation',
      'notification',
      'active',
      'trigger_fields',
      'created_at',
      'updated_at',
    ],
    mappings: {
      fk_model_id: 'table_id',
    },
    meta: {
      snakeCase: true,
      metaProps: ['notification'],
    },
    transformFn: (data) => {
      data.event = eventToV3[data.event] ?? data.event;
      return data;
    },
  });

  // Request builder: transforms V3 API request format to internal Hook model format
  protected requestBuilder = builderGenerator<
    HookV3CreateV3Type | HookV3UpdateV3Type
  >({
    allowed: [
      'title',
      'description',
      'event',
      'operation',
      'notification',
      'active',
      'trigger_fields',
      'table_id',
    ],
    mappings: {
      table_id: 'fk_model_id',
    },
    meta: {
      snakeCase: true,
      metaProps: ['notification'],
    },
    transformFn: (data) => {
      data.event = eventFromV3[data.event] ?? data.event ?? 'after';
      data.version = 'v3';
      return data;
    },
  });

  constructor(protected readonly hooksService: HooksService) {}

  async hookList(context: NcContext, param: { tableId: string }) {
	logger.debug(`>>> Entering hookList(context=${context},param=${param})`);
    const list = await Hook.list(context, { fk_model_id: param.tableId });

	logger.debug(`hookList(context=${context},param=${param}): list → ${list}`);
	logger.debug(`<<< Exiting hookList(context=${context},param=${param})`);
    return this.builder().build(list);
  }

  async hookGet(context: NcContext, param: { hookId: string }) {
	logger.debug(`>>> Entering hookGet(context=${context},param=${param})`);
    const hook = await Hook.get(context, param.hookId);

	const _start_hookGet = Date.now();
	logger.debug(`<<< Exiting hookGet(context=${context},param=${param})`);
    return this.builder().build(hook);
  }

  async hookCreate(
    context: NcContext,
    param: {
      tableId: string;
      hook: HookV3CreateV3Type;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering hookCreate(context=${context},param=${param})`);
    validatePayload(
      'swagger-v3.json#/components/schemas/HookV3Create',
      param.hook,
      true,
    );

    // Transform V3 request to internal format
    const hookData = this.requestBuilder().build(param.hook);

    const hook = await this.hooksService.hookCreate(context, {
      tableId: param.tableId,
      hook: hookData as HookReqType,
      req: param.req,
    });

	logger.debug(`<<< Exiting hookCreate(context=${context},param=${param})`);
    return this.builder().build(hook);
  }

  async hookUpdate(
    context: NcContext,
    param: {
      hookId: string;
      hook: HookV3UpdateV3Type;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering hookUpdate(context=${context},param=${param})`);
    validatePayload(
      'swagger-v3.json#/components/schemas/HookV3Update',
      param.hook,
      true,
    );

    // Transform V3 request to internal format
    const hookData = this.requestBuilder().build(param.hook);

    const hook = await this.hooksService.hookUpdate(context, {
      hookId: param.hookId,
      hook: hookData as HookReqType,
      req: param.req,
    });

	logger.debug(`<<< Exiting hookUpdate(context=${context},param=${param})`);
    return this.builder().build(hook);
  }

  async hookDelete(
    context: NcContext,
    param: { hookId: string; req: NcRequest },
  ) {
	logger.debug(`>>> Entering hookDelete(context=${context},param=${param})`);
	logger.debug(`<<< Exiting hookDelete(context=${context},param=${param})`);
    return await this.hooksService.hookDelete(context, param);
  }
}
