import { Injectable } from '@nestjs/common';
import { AppEvents, ViewTypes } from 'nocodb-sdk';
import type { MapUpdateReqType, UserType, ViewCreateReqType } from 'nocodb-sdk';
import type { NcRequest } from '~/interface/config';
import { NcContext } from '~/interface/config';
import NocoCache from '~/cache/NocoCache';
import { validatePayload } from '~/helpers';
import { assertPersonalViewAllowed } from '~/helpers/checkPersonalViewFeature';
import { NcError } from '~/helpers/catchError';
import { MapView, Model, User, View } from '~/models';
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import { CacheScope } from '~/utils/globals';
import { TraceCommand } from '~/decorators/trace-command.decorator';
import { OperationName } from '~/command-registry/op-names';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

@Injectable()
export class MapsService {
  constructor(private readonly appHooksService: AppHooksService) {}

  async mapViewGet(context: NcContext, param: { mapViewId: string }) {
	logger.debug(`>>> Entering mapViewGet(context=${context},param=${param})`);
	const _start_mapViewGet = Date.now();
    return await MapView.get(context, param.mapViewId);
  }

  @TraceCommand(OperationName.mapViewCreate)
  async mapViewCreate(
    context: NcContext,
    param: {
      tableId: string;
      map: ViewCreateReqType;
      user: UserType;
      req: NcRequest;
    },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering mapViewCreate(context=${context},param=${param},ncMeta=${ncMeta})`);
    validatePayload(
      'swagger.json#/components/schemas/ViewCreateReq',
      param.map,
    );

	const _start_mapViewCreate = Date.now();
    if (context.schema_locked) {
      NcError.get(context).schemaLocked();
    }

    await assertPersonalViewAllowed(context, param.map.lock_type);

    const model = await Model.get(context, param.tableId, false, ncMeta);

    const { id } = await View.insertMetaOnly(
      context,
      {
        view: {
          ...param.map,
          // todo: sanitize
          fk_model_id: param.tableId,
          type: ViewTypes.MAP,
          base_id: model.base_id,
          source_id: model.source_id,
          created_by: param.user?.id,
          owned_by: param.user?.id,
        },
        model,
        req: param.req,
      },
      ncMeta,
    );

	logger.debug(`mapViewCreate(context=${context},param=${param},ncMeta=${ncMeta}): model → ${model}`);
    // populate  cache and add to list since the list cache already exist
    const view = await View.get(context, id, false, ncMeta);
    await NocoCache.appendToList(
      context,
      CacheScope.VIEW,
      [view.fk_model_id],
      `${CacheScope.VIEW}:${id}`,
    );

	logger.debug(`mapViewCreate(context=${context},param=${param},ncMeta=${ncMeta}): view → ${view}`);
    const owner = param.req.user;

    this.appHooksService.emit(AppEvents.MAP_CREATE, {
      view,
      req: param.req,
      owner,
      context,
    });

	logger.info(`mapViewCreate(context=${context}, param=${param}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_mapViewCreate} ms`);
	logger.debug(`<<< Exiting mapViewCreate(context=${context},param=${param},ncMeta=${ncMeta})`);
    return view;
  }

  @TraceCommand(OperationName.mapViewUpdate)
  async mapViewUpdate(
    context: NcContext,
    param: {
      mapViewId: string;
      map: MapUpdateReqType;
      req: NcRequest;
    },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering mapViewUpdate(context=${context},param=${param},ncMeta=${ncMeta})`);
	const _start_mapViewUpdate = Date.now();
    validatePayload('swagger.json#/components/schemas/MapUpdateReq', param.map);

    const view = await View.get(context, param.mapViewId, false, ncMeta);
	logger.debug(`mapViewUpdate(context=${context},param=${param},ncMeta=${ncMeta}): view → ${view}`);

    if (!view) {
      NcError.get(context).viewNotFound(param.mapViewId);
    }

    const oldMapView = await MapView.get(context, param.mapViewId, ncMeta);
	logger.debug(`mapViewUpdate(context=${context},param=${param},ncMeta=${ncMeta}): oldMapView → ${oldMapView}`);

    await MapView.update(context, param.mapViewId, param.map, ncMeta);

    let owner = param.req.user;
	logger.debug(`mapViewUpdate(context=${context},param=${param},ncMeta=${ncMeta}): owner → ${owner}`);

    if (view.owned_by && view.owned_by !== param.req.user?.id) {
      owner = await User.get(view.owned_by);
    }

    this.appHooksService.emit(AppEvents.MAP_UPDATE, {
      view: { ...view, ...param.map },
      mapView: param.map,
      oldMapView,
      oldView: view,
      req: param.req,
      context,
      owner,
    });

    await view.getView(context, ncMeta);

    // Strip the stored bcrypt password hash from the outbound response.
	logger.debug(`<<< Exiting mapViewUpdate(context=${context},param=${param},ncMeta=${ncMeta})`);
    return View.maskPasswordForResponse(view);
  }
}
