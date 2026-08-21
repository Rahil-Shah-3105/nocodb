import type { BoolType } from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import View from '~/models/View';
import Noco from '~/Noco';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');
import { extractProps } from '~/helpers/extractProps';
import { CacheGetType, CacheScope, MetaTable } from '~/utils/globals';

export default class GalleryViewColumn {
  id: string;
  title?: string;
  show?: BoolType;
  order?: number;

  fk_view_id: string;
  fk_column_id: string;
  fk_workspace_id?: string;
  base_id?: string;
  source_id?: string;

  constructor(data: GalleryViewColumn) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async get(
    context: NcContext,
    galleryViewColumnId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering get(context=${context},galleryViewColumnId=${galleryViewColumnId},ncMeta=${ncMeta})`);
    let viewColumn =
      galleryViewColumnId &&
      (await NocoCache.get(
        context,
        `${CacheScope.GALLERY_VIEW_COLUMN}:${galleryViewColumnId}`,
        CacheGetType.TYPE_OBJECT,
      ));
    if (!viewColumn) {
      viewColumn = await ncMeta.metaGet2(
        context.workspace_id,
        context.base_id,
        MetaTable.GALLERY_VIEW_COLUMNS,
        galleryViewColumnId,
      );
      if (viewColumn) {
        await NocoCache.set(
          context,
          `${CacheScope.GALLERY_VIEW_COLUMN}:${galleryViewColumnId}`,
          viewColumn,
        );
      }
    }
	logger.debug(`<<< Exiting get(context=${context},galleryViewColumnId=${galleryViewColumnId},ncMeta=${ncMeta})`);
    return viewColumn && new GalleryViewColumn(viewColumn);
  }
  static async insert(
    context: NcContext,
    column: Partial<GalleryViewColumn>,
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
    ]);

    insertObj.order = await ncMeta.metaGetNextOrder(
      MetaTable.GALLERY_VIEW_COLUMNS,
      {
        fk_view_id: column.fk_view_id,
      },
    );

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
      MetaTable.GALLERY_VIEW_COLUMNS,
      insertObj,
    );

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
        CacheScope.GALLERY_VIEW_COLUMN,
        [column.fk_view_id],
        `${CacheScope.GALLERY_VIEW_COLUMN}:${id}`,
      );
      return viewColumn;
    });
  }

  public static async list(
    context: NcContext,
    viewId: string,
    ncMeta = Noco.ncMeta,
  ): Promise<GalleryViewColumn[]> {
    const cachedList = await NocoCache.getList(
      context,
      CacheScope.GALLERY_VIEW_COLUMN,
      [viewId],
    );
    let { list: views } = cachedList;
    const { isNoneList } = cachedList;
    if (!isNoneList && !views.length) {
	logger.debug(`>>> Entering list(context=${context},viewId=${viewId},ncMeta=${ncMeta})`);
      views = await ncMeta.metaList2(
        context.workspace_id,
        context.base_id,
        MetaTable.GALLERY_VIEW_COLUMNS,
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
        CacheScope.GALLERY_VIEW_COLUMN,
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
    return views?.map((v) => new GalleryViewColumn(v));
  }

  static async update(
    context: NcContext,
    columnId: string,
    body: Partial<GalleryViewColumn>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering update(context=${context},columnId=${columnId},body=${body},ncMeta=${ncMeta})`);
	const _start_update = Date.now();
    const updateObj = extractProps(body, ['order', 'show']);

	logger.debug(`update(context=${context},columnId=${columnId},body=${body},ncMeta=${ncMeta}): updateObj → ${updateObj}`);
    // set meta
    const res = await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.GALLERY_VIEW_COLUMNS,
      updateObj,
      columnId,
    );

    // get existing cache
    const key = `${CacheScope.GALLERY_VIEW_COLUMN}:${columnId}`;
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
