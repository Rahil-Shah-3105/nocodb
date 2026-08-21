import { Injectable } from '@nestjs/common';
import { AppEvents } from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
const logger = new Logger('CacheMgr');
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import { NcError } from '~/helpers/catchError';
import { PagedResponseImpl } from '~/helpers/PagedResponse';
import { Base, SyncSource } from '~/models';

@Injectable()
export class SyncService {
  constructor(private readonly appHooksService: AppHooksService) {}

  async syncSourceList(
    context: NcContext,
    param: { baseId: string; sourceId?: string },
  ) {
	logger.debug(`>>> Entering syncSourceList(context=${context},param=${param})`);
	logger.debug(`<<< Exiting syncSourceList(context=${context},param=${param})`);
    return new PagedResponseImpl(
      await SyncSource.list(context, param.baseId, param.sourceId),
    );
  }

  async syncCreate(
    context: NcContext,
    param: {
      baseId: string;
      sourceId?: string;
      userId: string;
      syncPayload: Partial<SyncSource>;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering syncCreate(context=${context},param=${param})`);
    const base = await Base.getWithInfo(context, param.baseId);

    const sync = await SyncSource.insert(context, {
      ...param.syncPayload,
      fk_user_id: param.userId,
      source_id: param.sourceId ? param.sourceId : base.sources[0].id,
      base_id: param.baseId,
    });

    this.appHooksService.emit(AppEvents.SYNC_SOURCE_CREATE, {
      syncSource: sync,
      req: param.req,
      context,
    });

	logger.debug(`syncCreate(context=${context},param=${param}): base → ${base}`);
	logger.debug(`<<< Exiting syncCreate(context=${context},param=${param})`);
    return sync;
  }

  async syncDelete(
    context: NcContext,
    param: { syncId: string; req: NcRequest },
  ) {
	logger.debug(`>>> Entering syncDelete(context=${context},param=${param})`);
	const _start_syncDelete = Date.now();
    const syncSource = await SyncSource.get(context, param.syncId);

	logger.debug(`syncDelete(context=${context},param=${param}): syncSource → ${syncSource}`);
    if (!syncSource) {
      NcError.get(context).badRequest('Sync source not found');
    }

    const res = await SyncSource.delete(context, param.syncId);

    this.appHooksService.emit(AppEvents.SYNC_SOURCE_DELETE, {
      syncSource,
      req: param.req,
      context,
    });
	logger.info(`syncDelete(context=${context}, param=${param}): API call took ${Date.now() - _start_syncDelete} ms`);
    return res;
  }

  async syncUpdate(
    context: NcContext,
    param: {
      syncId: string;
      syncPayload: Partial<SyncSource>;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering syncUpdate(context=${context},param=${param})`);
	const _start_syncUpdate = Date.now();
    const syncSource = await SyncSource.get(context, param.syncId);

	logger.debug(`syncUpdate(context=${context},param=${param}): syncSource → ${syncSource}`);
    if (!syncSource) {
      NcError.get(context).badRequest('Sync source not found');
    }

    const res = await SyncSource.update(
      context,
      param.syncId,
      param.syncPayload,
    );

    this.appHooksService.emit(AppEvents.SYNC_SOURCE_UPDATE, {
      syncSource,
      req: param.req,
      context,
    });

	logger.info(`syncUpdate(context=${context}, param=${param}): API call took ${Date.now() - _start_syncUpdate} ms`);
	logger.debug(`<<< Exiting syncUpdate(context=${context},param=${param})`);
    return res;
  }
}
