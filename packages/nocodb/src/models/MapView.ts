import type { MetaType } from 'nocodb-sdk';
import type { MapType } from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import View from '~/models/View';
import MapViewColumn from '~/models/MapViewColumn';
import { extractProps } from '~/helpers/extractProps';
import NocoCache from '~/cache/NocoCache';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { CacheGetType, CacheScope, MetaTable } from '~/utils/globals';
import { prepareForDb, prepareForResponse } from '~/utils/modelUtils';

export default class MapView implements MapType {
  fk_view_id: string;
  title: string;
  fk_workspace_id?: string;
  base_id?: string;
  source_id?: string;
  fk_geo_data_col_id?: string;
  meta?: MetaType;

  // below fields are not in use at this moment
  // keep them for time being
  show?: boolean;
  uuid?: string;
  public?: boolean;
  password?: string;
  show_all_fields?: boolean;

  constructor(data: MapView) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async get(
    context: NcContext,
    viewId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering get(context=${context},viewId=${viewId},ncMeta=${ncMeta})`);
    let view =
      viewId &&
      (await NocoCache.get(
        context,
        `${CacheScope.MAP_VIEW}:${viewId}`,
        CacheGetType.TYPE_OBJECT,
      ));
    if (!view) {
      view = await ncMeta.metaGet2(
        context.workspace_id,
        context.base_id,
        MetaTable.MAP_VIEW,
        {
          fk_view_id: viewId,
        },
      );
      await NocoCache.set(context, `${CacheScope.MAP_VIEW}:${viewId}`, view);
    }

	logger.debug(`<<< Exiting get(context=${context},viewId=${viewId},ncMeta=${ncMeta})`);
    return view && new MapView(view);
  }

  static async insert(
    context: NcContext,
    view: Partial<MapView>,
    ncMeta = Noco.ncMeta,
  ) {
	const _start_insert = Date.now();
    const insertObj = {
      base_id: view.base_id,
      source_id: view.source_id,
      fk_view_id: view.fk_view_id,
      fk_geo_data_col_id: view.fk_geo_data_col_id,
      meta: view.meta,
    };

    const viewRef = await View.get(
      context,
      insertObj.fk_view_id,
      false,
      ncMeta,
    );

    if (!insertObj.source_id) {
      insertObj.source_id = viewRef.source_id;
    }

    await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.MAP_VIEW,
      insertObj,
      true,
    );

	logger.debug(`<<< Exiting insert(context=${context},view=${view},ncMeta=${ncMeta})`);
    return this.get(context, view.fk_view_id, ncMeta);
  }

  static async update(
    context: NcContext,
    mapId: string,
    body: Partial<MapView>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering update(context=${context},mapId=${mapId},body=${body},ncMeta=${ncMeta})`);
    const updateObj = extractProps(body, ['fk_geo_data_col_id', 'meta']);

	logger.debug(`update(context=${context},mapId=${mapId},body=${body},ncMeta=${ncMeta}): updateObj → ${updateObj}`);
    if (body.fk_geo_data_col_id != null) {
      const mapViewColumns = await MapViewColumn.list(context, mapId);
      const mapViewMappedByColumn = mapViewColumns.find(
        (mapViewColumn) =>
          mapViewColumn.fk_column_id === body.fk_geo_data_col_id,
      );
	logger.debug(`update(context=${context},mapId=${mapId},body=${body},ncMeta=${ncMeta}): mapViewColumns → ${mapViewColumns}`);
      await View.updateColumn(context, mapId, mapViewMappedByColumn.id, {
        show: true,
      });
    }

    // update meta
    const res = await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.MAP_VIEW,
      prepareForDb(updateObj),
      {
        fk_view_id: mapId,
      },
    );

    await NocoCache.update(
      context,
      `${CacheScope.MAP_VIEW}:${mapId}`,
      prepareForResponse(updateObj),
    );

	logger.debug(`<<< Exiting update(context=${context},mapId=${mapId},body=${body},ncMeta=${ncMeta})`);
    return res;
  }
}
