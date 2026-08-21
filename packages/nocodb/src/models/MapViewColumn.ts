import type { BoolType } from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import View from '~/models/View';
import Noco from '~/Noco';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');
import { CacheGetType, CacheScope, MetaTable } from '~/utils/globals';
import { extractProps } from '~/helpers/extractProps';

export default class MapViewColumn {
  id: string;
  show?: BoolType;
  order?: number;

  fk_view_id: string;
  fk_column_id: string;
  fk_workspace_id?: string;
  base_id?: string;
  source_id?: string;

  constructor(data: MapViewColumn) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async get(
    context: NcContext,
    mapViewColumnId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering get(context=${context},mapViewColumnId=${mapViewColumnId},ncMeta=${ncMeta})`);
    let viewColumn =
      mapViewColumnId &&
      (await NocoCache.get(
        context,
        `${CacheScope.MAP_VIEW_COLUMN}:${mapViewColumnId}`,
        CacheGetType.TYPE_OBJECT,
      ));
    if (!viewColumn) {
      viewColumn = await ncMeta.metaGet2(
        context.workspace_id,
        context.base_id,
        MetaTable.MAP_VIEW_COLUMNS,
        mapViewColumnId,
      );
      if (viewColumn) {
        await NocoCache.set(
          context,
          `${CacheScope.MAP_VIEW_COLUMN}:${mapViewColumnId}`,
          viewColumn,
        );
      }
    }
	logger.debug(`<<< Exiting get(context=${context},mapViewColumnId=${mapViewColumnId},ncMeta=${ncMeta})`);
    return viewColumn && new MapViewColumn(viewColumn);
  }
  static async insert(
    context: NcContext,
    column: Partial<MapViewColumn>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(context=${context},column=${column},ncMeta=${ncMeta})`);
	const _start_insert = Date.now();
    const insertObj = {
      fk_view_id: column.fk_view_id,
      fk_column_id: column.fk_column_id,
      order: await ncMeta.metaGetNextOrder(MetaTable.MAP_VIEW_COLUMNS, {
        fk_view_id: column.fk_view_id,
      }),
      show: column.show,
      base_id: column.base_id,
      source_id: column.source_id,
    };

    if (!insertObj.source_id) {
      const viewRef = await View.get(
        context,
        insertObj.fk_view_id,
        false,
        ncMeta,
      );
      insertObj.source_id = viewRef.source_id;
	logger.debug(`insert(context=${context},column=${column},ncMeta=${ncMeta}): insertObj.source_id → ${insertObj.source_id}`);
    }

    const { id } = await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.MAP_VIEW_COLUMNS,
      insertObj,
    );

	logger.debug(`<<< Exiting insert(context=${context},column=${column},ncMeta=${ncMeta})`);
    return this.get(context, id, ncMeta).then(async (viewCol) => {
      await NocoCache.appendToList(
        context,
        CacheScope.MAP_VIEW_COLUMN,
        [column.fk_view_id],
        `${CacheScope.MAP_VIEW_COLUMN}:${id}`,
      );
      return viewCol;
    });
  }

  public static async list(
    context: NcContext,
    viewId: string,
    ncMeta = Noco.ncMeta,
  ): Promise<MapViewColumn[]> {
    const cachedList = await NocoCache.getList(
      context,
      CacheScope.MAP_VIEW_COLUMN,
      [viewId],
    );
    let { list: views } = cachedList;
    const { isNoneList } = cachedList;
    if (!isNoneList && !views.length) {
	logger.debug(`>>> Entering list(context=${context},viewId=${viewId},ncMeta=${ncMeta})`);
      views = await ncMeta.metaList2(
        context.workspace_id,
        context.base_id,
        MetaTable.MAP_VIEW_COLUMNS,
        {
          condition: {
            fk_view_id: viewId,
          },
          orderBy: {
            order: 'asc',
          },
        },
      );
      await NocoCache.setList(
        context,
        CacheScope.MAP_VIEW_COLUMN,
        [viewId],
        views,
      );
    }
    views.sort(
      (a, b) =>
        (a.order != null ? a.order : Infinity) -
        (b.order != null ? b.order : Infinity),
    );
	logger.debug(`<<< Exiting list(context=${context},viewId=${viewId},ncMeta=${ncMeta})`);
    return views?.map((v) => new MapViewColumn(v));
  }

  // todo: update prop names
  static async update(
    context: NcContext,
    columnId: string,
    body: Partial<MapViewColumn>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering update(context=${context},columnId=${columnId},body=${body},ncMeta=${ncMeta})`);
	const _start_update = Date.now();
    const updateObj = extractProps(body, [
      'order',
      'show',
      'width',
      'group_by',
      'group_by_order',
      'group_by_sort',
    ]);

    // set meta
    const res = await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.MAP_VIEW_COLUMNS,
      updateObj,
      columnId,
    );

    // get existing cache
    const key = `${CacheScope.MAP_VIEW_COLUMN}:${columnId}`;
	logger.warn(`update(context=${context},columnId=${columnId},body=${body},ncMeta=${ncMeta}): key → ${key}`);
    await NocoCache.update(context, key, updateObj);

    // on view column update, delete any optimised single query cache
    {
      const viewCol = await this.get(context, columnId, ncMeta);
	logger.debug(`update(context=${context},columnId=${columnId},body=${body},ncMeta=${ncMeta}): viewCol → ${viewCol}`);
      if (viewCol?.fk_view_id) {
        const view = await View.get(context, viewCol.fk_view_id, false, ncMeta);
		logger.debug(`update(context=${context},columnId=${columnId},body=${body},ncMeta=${ncMeta}): view → ${view}`);
        if (view) {
          await View.clearSingleQueryCache(context, view.fk_model_id, [view]);
        }
      }
    }

	logger.info(`update(context=${context}, columnId=${columnId}, body=${body}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_update} ms`);
	logger.debug(`<<< Exiting update(context=${context},columnId=${columnId},body=${body},ncMeta=${ncMeta})`);
    return res;
  }
}
