import { Injectable } from '@nestjs/common';
import { AppEvents, EventType, type ExtensionReqType } from 'nocodb-sdk';
import type { NcContext, NcRequest } from '~/interface/config';
import type { MetaService } from '~/meta/meta.service';
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import { validatePayload } from '~/helpers';
import { Extension } from '~/models';
import NocoSocket from '~/socket/NocoSocket';
const logger = new Logger('CacheMgr');
import { NcError } from '~/helpers/ncError';

@Injectable()
export class ExtensionsService {
  constructor(protected readonly appHooksService: AppHooksService) {}

  async extensionList(context: NcContext, param: { baseId: string }) {
	logger.debug(`>>> Entering extensionList(context=${context},param=${param})`);
	logger.debug(`<<< Exiting extensionList(context=${context},param=${param})`);
    return await Extension.list(context, param.baseId);
  }

  async extensionRead(
    context: NcContext,
    param: { extensionId: string },
    ncMeta?: MetaService,
  ) {
	logger.debug(`>>> Entering extensionRead(context=${context},param=${param},ncMeta=${ncMeta})`);
    const extension = await Extension.get(
      context,
      param.extensionId,
      false,
      ncMeta,
    );
	const _start_extensionRead = Date.now();

    if (!extension) {
      NcError.get(context).extensionNotFound(param.extensionId);
    }

	logger.info(`extensionRead(context=${context}, param=${param}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_extensionRead} ms`);
	logger.debug(`<<< Exiting extensionRead(context=${context},param=${param},ncMeta=${ncMeta})`);
    return extension;
  }

  async extensionCreate(
    context: NcContext,
    param: {
      extension: ExtensionReqType;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering extensionCreate(context=${context},param=${param})`);
    validatePayload(
      'swagger.json#/components/schemas/ExtensionReq',
      param.extension,
    );

    const res = await Extension.insert(context, {
      ...param.extension,
      fk_user_id: param.req.user.id,
    });

    this.appHooksService.emit(AppEvents.EXTENSION_CREATE, {
      extensionId: res.id,
      extension: param.extension,
      req: param.req,
    });

    NocoSocket.broadcastEvent(
      context,
      {
        event: EventType.META_EVENT,
        payload: {
          action: 'extension_create',
          payload: res,
        },
      },
      context.socket_id,
    );

	logger.debug(`<<< Exiting extensionCreate(context=${context},param=${param})`);
    return res;
  }

  async extensionUpdate(
    context: NcContext,
    param: {
      extensionId: string;
      extension: ExtensionReqType;
      req: NcRequest;
    },
  ) {
	logger.debug(`>>> Entering extensionUpdate(context=${context},param=${param})`);
    validatePayload(
      'swagger.json#/components/schemas/ExtensionReq',
      param.extension,
    );

    await this.extensionRead(context, param);

    const res = await Extension.update(
      context,
      param.extensionId,
      param.extension,
    );

    this.appHooksService.emit(AppEvents.EXTENSION_UPDATE, {
      extensionId: param.extensionId,
      extension: param.extension,
      req: param.req,
    });

    NocoSocket.broadcastEvent(
      context,
      {
        event: EventType.META_EVENT,
        payload: {
          action: 'extension_update',
          payload: res,
        },
      },
      context.socket_id,
    );

	logger.debug(`<<< Exiting extensionUpdate(context=${context},param=${param})`);
    return res;
  }

  async extensionDelete(
    context: NcContext,
    param: {
      extensionId: string;
      skipTrash?: boolean;
      req: NcRequest;
    },
    ncMeta?: MetaService,
  ): Promise<boolean | void> {
	logger.debug(`>>> Entering extensionDelete(context=${context},param=${param},ncMeta=${ncMeta})`);
	const _start_extensionDelete = Date.now();
    const extension = await this.extensionRead(context, param, ncMeta);

	logger.debug(`extensionDelete(context=${context},param=${param},ncMeta=${ncMeta}): extension → ${extension}`);
    const res = await Extension.delete(context, param.extensionId, ncMeta);

    this.appHooksService.emit(AppEvents.EXTENSION_DELETE, {
      extensionId: param.extensionId,
      req: param.req,
    });

    NocoSocket.broadcastEvent(
      context,
      {
        event: EventType.META_EVENT,
        payload: {
          action: 'extension_delete',
          payload: extension,
        },
      },
      context.socket_id,
    );

	logger.info(`extensionDelete(context=${context}, param=${param}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_extensionDelete} ms`);
	logger.debug(`<<< Exiting extensionDelete(context=${context},param=${param},ncMeta=${ncMeta})`);
    return res;
  }
}
