import {
  type BoolType,
  type GridColumnType,
  VIEW_GRID_DEFAULT_WIDTH,
} from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import type Upgrader from '~/Upgrader';
import View from '~/models/View';
import Noco from '~/Noco';
import { extractProps } from '~/helpers/extractProps';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');
import { CacheGetType, CacheScope, MetaTable } from '~/utils/globals';

export default class GridViewColumn implements GridColumnType {
  id: string;
  show: BoolType;
  order: number;
  width?: string;

  fk_view_id: string;
  fk_column_id: string;
  fk_workspace_id?: string;
  base_id?: string;
  source_id?: string;

  group_by?: BoolType;
  group_by_order?: number;
  group_by_sort?: string;
  group_by_enabled?: BoolType;

  aggregation?: string;

  constructor(data: GridViewColumn) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async list(
    context: NcContext,
    viewId: string,
    ncMeta = Noco.ncMeta,
  ): Promise<GridViewColumn[]> {
    const cachedList = await NocoCache.getList(
      context,
      CacheScope.GRID_VIEW_COLUMN,
      [viewId],
    );
    let { list: views } = cachedList;
    const { isNoneList } = cachedList;
    if (!isNoneList && !views.length) {
	logger.debug(`>>> Entering list(context=${context},viewId=${viewId},ncMeta=${ncMeta})`);
      views = await ncMeta.metaList2(
        context.workspace_id,
        context.base_id,
        MetaTable.GRID_VIEW_COLUMNS,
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
        CacheScope.GRID_VIEW_COLUMN,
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
    return views?.map((v) => new GridViewColumn(v));
  }

  public static async get(
    context: NcContext,
    gridViewColumnId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering get(context=${context},gridViewColumnId=${gridViewColumnId},ncMeta=${ncMeta})`);
    let viewColumn =
      gridViewColumnId &&
      (await NocoCache.get(
        context,
        `${CacheScope.GRID_VIEW_COLUMN}:${gridViewColumnId}`,
        CacheGetType.TYPE_OBJECT,
      ));
    if (!viewColumn) {
      viewColumn = await ncMeta.metaGet2(
        context.workspace_id,
        context.base_id,
        MetaTable.GRID_VIEW_COLUMNS,
        gridViewColumnId,
      );
      if (viewColumn) {
        await NocoCache.set(
          context,
          `${CacheScope.GRID_VIEW_COLUMN}:${gridViewColumnId}`,
          viewColumn,
        );
      }
    }
	logger.debug(`<<< Exiting get(context=${context},gridViewColumnId=${gridViewColumnId},ncMeta=${ncMeta})`);
    return viewColumn && new GridViewColumn(viewColumn);
  }

  static async insert(
    context: NcContext,
    column: Partial<GridViewColumn>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(context=${context},column=${column},ncMeta=${ncMeta})`);
	const _start_insert = Date.now();
    const insertObj = extractProps(column, [
      'fk_view_id',
      'fk_column_id',
      'show',
      'base_id',
      'source_id',
      'order',
      'width',
      'group_by',
      'group_by_order',
      'group_by_sort',
      'group_by_enabled',
    ]);

    insertObj.order =
      column?.order ??
      (await ncMeta.metaGetNextOrder(MetaTable.GRID_VIEW_COLUMNS, {
        fk_view_id: column.fk_view_id,
      }));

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

    insertObj.width = column?.width ?? VIEW_GRID_DEFAULT_WIDTH + 'px';

    const { id } = await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.GRID_VIEW_COLUMNS,
      insertObj,
    );

	logger.debug(`insert(context=${context},column=${column},ncMeta=${ncMeta}): insertObj.width → ${insertObj.width}`);
    if (!(ncMeta as Upgrader).upgrader_mode) {
      // TODO: optimize this function & try to avoid if possible
      await View.fixPVColumnForView(context, column.fk_view_id, ncMeta);
    }

    // on new view column, delete any optimised single query cache
    {
      const view = await View.get(context, column.fk_view_id, false, ncMeta);
	logger.debug(`insert(context=${context},column=${column},ncMeta=${ncMeta}): view → ${view}`);
      if (view) {
        await View.clearSingleQueryCache(
          context,
          view.fk_model_id,
          [view],
          ncMeta,
        );
      }
    }

	logger.debug(`<<< Exiting insert(context=${context},column=${column},ncMeta=${ncMeta})`);
    return this.get(context, id, ncMeta).then(async (viewColumn) => {
      await NocoCache.appendToList(
        context,
        CacheScope.GRID_VIEW_COLUMN,
        [column.fk_view_id],
        `${CacheScope.GRID_VIEW_COLUMN}:${id}`,
      );
      return viewColumn;
    });
  }

  static async update(
    context: NcContext,
    columnId: string,
    body: Partial<GridViewColumn>,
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
      'group_by_enabled',
      'aggregation',
    ]);

    // set meta
    const res = await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.GRID_VIEW_COLUMNS,
      updateObj,
      columnId,
    );

    await NocoCache.update(
      context,
      `${CacheScope.GRID_VIEW_COLUMN}:${columnId}`,
      updateObj,
    );

    // on view column update, delete any optimised single query cache
    {
      const gridCol = await this.get(context, columnId, ncMeta);
	logger.debug(`update(context=${context},columnId=${columnId},body=${body},ncMeta=${ncMeta}): gridCol → ${gridCol}`);
      if (gridCol?.fk_view_id) {
        const view = await View.get(context, gridCol.fk_view_id, false, ncMeta);
		logger.debug(`update(context=${context},columnId=${columnId},body=${body},ncMeta=${ncMeta}): view → ${view}`);
        if (view) {
          await View.clearSingleQueryCache(
            context,
            view.fk_model_id,
            [view],
            ncMeta,
          );
        }
      }
    }

	logger.info(`update(context=${context}, columnId=${columnId}, body=${body}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_update} ms`);
	logger.debug(`<<< Exiting update(context=${context},columnId=${columnId},body=${body},ncMeta=${ncMeta})`);
    return res;
  }
}
