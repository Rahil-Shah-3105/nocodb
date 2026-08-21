import type { SortType } from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import Model from '~/models/Model';
import Column from '~/models/Column';
import Noco from '~/Noco';
import {
  CacheDelDirection,
  CacheGetType,
  CacheScope,
  MetaTable,
} from '~/utils/globals';
import NocoCache from '~/cache/NocoCache';
import { extractProps } from '~/helpers/extractProps';
import View from '~/models/View';
const logger = new Logger('CacheMgr');
import { isReplay } from '~/helpers/replayScope';

export default class Sort {
  id: string;

  fk_view_id?: string;
  fk_column_id?: string;
  // When set, this sort is scoped to a lookup column (it orders the
  // relation sub-query for that column) instead of a view — mirrors
  // Filter.fk_link_col_id used by the "limit records by conditions" feature.
  fk_lookup_col_id?: string;
  fk_level_id?: string;
  direction?: 'asc' | 'desc' | 'count-desc' | 'count-asc';
  enabled?: boolean;
  order?: number;
  fk_workspace_id?: string;
  base_id?: string;
  source_id?: string;

  constructor(data: Partial<SortType>) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  // skip viewWebhookManager for this, Sort.deleteAll is not a standalone operation, it's invoked by view service
  public static async deleteAll(
    context: NcContext,
    viewId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering deleteAll(context=${context},viewId=${viewId},ncMeta=${ncMeta})`);
    await NocoCache.deepDel(
      context,
      `${CacheScope.SORT}:${viewId}`,
      CacheDelDirection.PARENT_TO_CHILD,
    );
	const _start_deleteAll = Date.now();
    await ncMeta.metaDelete(
      context.workspace_id,
      context.base_id,
      MetaTable.SORT,
      {
        fk_view_id: viewId,
      },
    );

    // on delete, delete any optimised single query cache
    {
      const view = await View.get(context, viewId, false, ncMeta);
	logger.debug(`deleteAll(context=${context},viewId=${viewId},ncMeta=${ncMeta}): view → ${view}`);
	logger.info(`deleteAll(context=${context}, viewId=${viewId}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_deleteAll} ms`);
      if (view) {
        await View.clearSingleQueryCache(
          context,
          view.fk_model_id,
          [view],
          ncMeta,
        );
		logger.debug(`<<< Exiting deleteAll(context=${context},viewId=${viewId},ncMeta=${ncMeta})`);
      }
    }
  }

  public static async insert(
    context: NcContext,
    sortObj: Partial<Sort> & { push_to_top?: boolean; order?: number },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(context=${context},sortObj=${sortObj},ncMeta=${ncMeta})`);
    const insertObj = extractProps(sortObj, [
      'id',
      'fk_view_id',
      'fk_column_id',
      'fk_lookup_col_id',
      'fk_level_id',
      'direction',
      'enabled',
      'base_id',
      'source_id',
    ]);

    // A sort belongs to a view OR (for lookup-scoped sorts) a lookup column.
    const parentCond = sortObj.fk_lookup_col_id
      ? { fk_lookup_col_id: sortObj.fk_lookup_col_id }
      : { fk_view_id: sortObj.fk_view_id };

    const replayKeepOrder = isReplay() && sortObj.order != null;
	logger.debug(`insert(context=${context},sortObj=${sortObj},ncMeta=${ncMeta}): replayKeepOrder → ${replayKeepOrder}`);
    if (replayKeepOrder) {
      insertObj.order = sortObj.order;
    } else {
      // todo: implement a generic function
      insertObj.order = sortObj.push_to_top
        ? 1
        : (+(
            await ncMeta
              .knex(MetaTable.SORT)
              .max('order', { as: 'order' })
              .where(parentCond)
              .first()
          )?.order || 0) + 1;
    }

    const model = await Column.get(
      context,
      { colId: sortObj.fk_column_id },
      ncMeta,
    );

	const _startApi_insert = Date.now();
	logger.info(`insert(context=${context}, sortObj=${sortObj}, ncMeta=${ncMeta}): API call took ${Date.now() - _startApi_insert} ms`);
    if (!sortObj.source_id) {
      insertObj.source_id = model.source_id;
    }

    // increment existing order
    if (sortObj.push_to_top) {
	logger.debug(`insert(context=${context},sortObj=${sortObj},ncMeta=${ncMeta}): insertObj.source_id → ${insertObj.source_id}`);
      await ncMeta.knex(MetaTable.SORT).where(parentCond).increment('order', 1);
    }

    if (isReplay() && sortObj.id) {
      insertObj.id = sortObj.id;
	logger.debug(`insert(context=${context},sortObj=${sortObj},ncMeta=${ncMeta}): insertObj.id → ${insertObj.id}`);
    }

    const row = await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.SORT,
      insertObj,
    );
    if (sortObj.push_to_top) {
      // Refresh the list cache for whichever parent this sort belongs to — a
      // view (`[fk_view_id]`) or a lookup column (`['lookup', fk_lookup_col_id]`,
      // the distinct prefix used by listByLookupColumn). Keying on fk_view_id
      // unconditionally would corrupt the cache for lookup-scoped sorts.
      const listCacheKey = sortObj.fk_lookup_col_id
        ? ['lookup', sortObj.fk_lookup_col_id]
        : [sortObj.fk_view_id];
      const sortList = await ncMeta.metaList2(
        context.workspace_id,
        context.base_id,
        MetaTable.SORT,
        {
          condition: parentCond,
          orderBy: {
            order: 'asc',
          },
        },
      );
      await NocoCache.setList(context, CacheScope.SORT, listCacheKey, sortList);
    }
    // on insert, delete any optimised single query cache
    await Sort.clearSingleQueryCacheForSort(context, row, ncMeta);

	logger.debug(`<<< Exiting insert(context=${context},sortObj=${sortObj},ncMeta=${ncMeta})`);
    return this.get(context, row.id, ncMeta).then(async (sort) => {
      if (!sortObj.push_to_top) {
        if (sortObj.fk_view_id)
          await NocoCache.appendToList(
            context,
            CacheScope.SORT,
            [sortObj.fk_view_id],
            `${CacheScope.SORT}:${row.id}`,
          );
        if (sortObj.fk_column_id)
          await NocoCache.appendToList(
            context,
            CacheScope.SORT,
            [sortObj.fk_column_id],
            `${CacheScope.SORT}:${row.id}`,
          );
        // Lookup-scoped list cache (distinct prefix to avoid colliding with the
        // view/column lists), mirrored by listByLookupColumn().
        if (sortObj.fk_lookup_col_id)
          await NocoCache.appendToList(
            context,
            CacheScope.SORT,
            ['lookup', sortObj.fk_lookup_col_id],
            `${CacheScope.SORT}:${row.id}`,
          );
      }
      return sort;
    });
  }

  public getColumn(context: NcContext, ncMeta = Noco.ncMeta): Promise<Column> {
	logger.debug(`>>> Entering getColumn(context=${context},ncMeta=${ncMeta})`);
    if (!this.fk_column_id) return null;
	logger.debug(`<<< Exiting getColumn(context=${context},ncMeta=${ncMeta})`);
    return Column.get(
      context,
      {
        colId: this.fk_column_id,
      },
      ncMeta,
    );
  }

  public static async list(
    context: NcContext,
    { viewId }: { viewId: string },
    ncMeta = Noco.ncMeta,
  ): Promise<Sort[]> {
    if (!viewId) return null;
    const cachedList = await NocoCache.getList(context, CacheScope.SORT, [
      viewId,
    ]);
    let { list: sortList } = cachedList;
    const { isNoneList } = cachedList;
    if (!isNoneList && !sortList.length) {
	logger.debug(`>>> Entering list(context=${context},ncMeta=${ncMeta})`);
      sortList = await ncMeta.metaList2(
        context.workspace_id,
        context.base_id,
        MetaTable.SORT,
        {
          condition: { fk_view_id: viewId },
          orderBy: {
            order: 'asc',
          },
        },
      );
      await NocoCache.setList(context, CacheScope.SORT, [viewId], sortList);
    }
    sortList.sort(
      (a, b) =>
        (a.order != null ? a.order : Infinity) -
        (b.order != null ? b.order : Infinity),
    );
	logger.debug(`<<< Exiting list(context=${context},ncMeta=${ncMeta})`);
    return sortList.map((s) => new Sort(s));
  }

  // Sorts scoped to a lookup column (used to order the relation sub-query).
  // Mirrors Filter.allLinkFilterList; cached under a distinct 'lookup' prefix.
  public static async listByLookupColumn(
    context: NcContext,
    { columnId }: { columnId: string },
    ncMeta = Noco.ncMeta,
  ): Promise<Sort[]> {
    if (!columnId) return [];
    const cachedList = await NocoCache.getList(context, CacheScope.SORT, [
      'lookup',
      columnId,
    ]);
    let { list: sortList } = cachedList;
    const { isNoneList } = cachedList;
    if (!isNoneList && !sortList.length) {
	logger.debug(`>>> Entering listByLookupColumn(context=${context},ncMeta=${ncMeta})`);
      sortList = await ncMeta.metaList2(
        context.workspace_id,
        context.base_id,
        MetaTable.SORT,
        {
          condition: { fk_lookup_col_id: columnId },
          orderBy: { order: 'asc' },
        },
      );
      await NocoCache.setList(
        context,
        CacheScope.SORT,
        ['lookup', columnId],
        sortList,
      );
    }
    sortList.sort(
      (a, b) =>
        (a.order != null ? a.order : Infinity) -
        (b.order != null ? b.order : Infinity),
    );
	logger.debug(`<<< Exiting listByLookupColumn(context=${context},ncMeta=${ncMeta})`);
    return sortList.map((s) => new Sort(s));
  }

  // Clear the single-query cache for the model a sort affects: the view's model
  // for view sorts, or the model owning the lookup column for lookup sorts.
  private static async clearSingleQueryCacheForSort(
    context: NcContext,
    sort: { fk_view_id?: string; fk_lookup_col_id?: string },
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering clearSingleQueryCacheForSort(context=${context},sort=${sort},ncMeta=${ncMeta})`);
	const _start_clearSingleQueryCacheForSort = Date.now();
	logger.info(`clearSingleQueryCacheForSort(context=${context}, sort=${sort}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_clearSingleQueryCacheForSort} ms`);
    if (sort?.fk_view_id) {
      const view = await View.get(context, sort.fk_view_id, false, ncMeta);
	logger.debug(`clearSingleQueryCacheForSort(context=${context},sort=${sort},ncMeta=${ncMeta}): view → ${view}`);
      if (view) {
        await View.clearSingleQueryCache(
          context,
          view.fk_model_id,
          [view],
          ncMeta,
        );
      }
    } else if (sort?.fk_lookup_col_id) {
      const lookupCol = await Column.get(
        context,
        { colId: sort.fk_lookup_col_id },
        ncMeta,
      );
      if (lookupCol?.fk_model_id) {
		logger.debug(`<<< Exiting clearSingleQueryCacheForSort(context=${context},sort=${sort},ncMeta=${ncMeta})`);
        await View.clearSingleQueryCache(
          context,
          lookupCol.fk_model_id,
          undefined,
          ncMeta,
        );
      }
    }
  }

  public static async update(
    context: NcContext,
    sortId,
    body,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering update(context=${context},sortId=${sortId},body=${body},ncMeta=${ncMeta})`);
	const _start_update = Date.now();
    const updateObj = extractProps(body, [
      'fk_column_id',
      'direction',
      'enabled',
      'order',
    ]);

    // set meta
    const res = await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.SORT,
      updateObj,
      sortId,
    );

    await NocoCache.update(context, `${CacheScope.SORT}:${sortId}`, updateObj);

    // on update, delete any optimised single query cache
    {
      const sort = await this.get(context, sortId, ncMeta);
	logger.debug(`update(context=${context},sortId=${sortId},body=${body},ncMeta=${ncMeta}): sort → ${sort}`);
      await Sort.clearSingleQueryCacheForSort(context, sort, ncMeta);
    }

	logger.info(`update(context=${context}, sortId=${sortId}, body=${body}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_update} ms`);
	logger.debug(`<<< Exiting update(context=${context},sortId=${sortId},body=${body},ncMeta=${ncMeta})`);
    return res;
  }

  public static async delete(
    context: NcContext,
    sortId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering delete(context=${context},sortId=${sortId},ncMeta=${ncMeta})`);
	const _start_delete = Date.now();
    const sort = await this.get(context, sortId, ncMeta);

    await ncMeta.metaDelete(
      context.workspace_id,
      context.base_id,
      MetaTable.SORT,
      sortId,
    );

    await NocoCache.deepDel(
      context,
      `${CacheScope.SORT}:${sortId}`,
      CacheDelDirection.CHILD_TO_PARENT,
    );

	logger.info(`delete(context=${context}, sortId=${sortId}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_delete} ms`);
    // on delete, delete any optimised single query cache
    await Sort.clearSingleQueryCacheForSort(context, sort, ncMeta);
	logger.debug(`delete(context=${context},sortId=${sortId},ncMeta=${ncMeta}): sort → ${sort}`);
  }

  public static async get(context: NcContext, id: any, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering get(context=${context},id=${id},ncMeta=${ncMeta})`);
    let sortData =
      id &&
      (await NocoCache.get(
        context,
        `${CacheScope.SORT}:${id}`,
        CacheGetType.TYPE_OBJECT,
      ));
    if (!sortData) {
      sortData = await ncMeta.metaGet2(
        context.workspace_id,
        context.base_id,
        MetaTable.SORT,
        id,
      );
      await NocoCache.set(context, `${CacheScope.SORT}:${id}`, sortData);
    }
	logger.debug(`<<< Exiting get(context=${context},id=${id},ncMeta=${ncMeta})`);
    return sortData && new Sort(sortData);
  }

  public async getModel(
    context: NcContext,
    ncMeta = Noco.ncMeta,
  ): Promise<Model> {
	logger.debug(`>>> Entering getModel(context=${context},ncMeta=${ncMeta})`);
    return Model.getByIdOrName(
      context,
      {
        id: this.fk_view_id,
      },
      ncMeta,
    );
	logger.debug(`<<< Exiting getModel(context=${context},ncMeta=${ncMeta})`);
  }
}

export interface SortObject {
  id?: string;
  fk_view_id: string;
  fk_column_id?: string;
  direction?: 'asc' | 'desc';
}
