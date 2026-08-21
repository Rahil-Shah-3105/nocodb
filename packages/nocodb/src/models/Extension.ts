import { PlanLimitTypes } from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import { prepareForDb, prepareForResponse } from '~/utils/modelUtils';
import Noco from '~/Noco';
import { extractProps } from '~/helpers/extractProps';
import {
  CacheDelDirection,
  CacheGetType,
  CacheScope,
  MetaTable,
} from '~/utils/globals';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');
import { isReplay } from '~/helpers/replayScope';

export default class Extension {
  id?: string;
  fk_workspace_id?: string;
  base_id?: string;
  fk_user_id?: string;
  extension_id?: string;
  title?: string;
  kv_store?: any;
  meta?: any;
  order?: number;

  constructor(extension: Partial<Extension>) {
	logger.debug(`>>> Entering constructor(extension=${extension})`);
    Object.assign(this, extension);
	logger.debug(`<<< Exiting constructor(extension=${extension})`);
  }

  public static async get(
    context: NcContext,
    extensionId: string,
    includeDeleted = false,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering get(context=${context},extensionId=${extensionId},includeDeleted=${includeDeleted},ncMeta=${ncMeta})`);
    let extension = await NocoCache.get(
      context,
      `${CacheScope.EXTENSION}:${extensionId}`,
      CacheGetType.TYPE_OBJECT,
    );

	logger.debug(`get(context=${context},extensionId=${extensionId},includeDeleted=${includeDeleted},ncMeta=${ncMeta}): extension → ${extension}`);
    if (!extension) {
      extension = await ncMeta.metaGet2(
        context.workspace_id,
        context.base_id,
        MetaTable.EXTENSIONS,
        extensionId,
      );

      if (extension) {
        extension = prepareForResponse(extension, ['kv_store', 'meta']);
        NocoCache.set(
          context,
          `${CacheScope.EXTENSION}:${extensionId}`,
          extension,
        );
      }
    }

    if (extension?.deleted && !includeDeleted) return null;

	logger.debug(`<<< Exiting get(context=${context},extensionId=${extensionId},includeDeleted=${includeDeleted},ncMeta=${ncMeta})`);
    return extension && new Extension(extension);
  }

  static async list(
    context: NcContext,
    baseId: string,
    includeDeleted = false,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering list(context=${context},baseId=${baseId},includeDeleted=${includeDeleted},ncMeta=${ncMeta})`);
    const cachedList = await NocoCache.getList(context, CacheScope.EXTENSION, [
      baseId,
    ]);
    let { list: extensionList } = cachedList;
    const { isNoneList } = cachedList;
    if (!isNoneList && !extensionList.length) {
      extensionList = await ncMeta.metaList2(
        context.workspace_id,
        context.base_id,
        MetaTable.EXTENSIONS,
        {
          condition: {
            base_id: baseId,
          },
          orderBy: {
            created_at: 'asc',
          },
        },
      );

      if (extensionList) {
        extensionList = extensionList.map((extension) =>
          prepareForResponse(extension, ['kv_store', 'meta']),
        );
        await NocoCache.setList(
          context,
          CacheScope.EXTENSION,
          [baseId],
          extensionList,
        );
      }
    }

    if (!includeDeleted) {
      extensionList = extensionList.filter((e) => !e.deleted);
    }

    return extensionList
      ?.sort((a, b) => (a?.order ?? Infinity) - (b?.order ?? Infinity))
      .map((extension) => new Extension(extension));
	logger.debug(`<<< Exiting list(context=${context},baseId=${baseId},includeDeleted=${includeDeleted},ncMeta=${ncMeta})`);
  }

  public static async insert(
    context: NcContext,
    extension: Partial<Extension>,
    ncMeta = Noco.ncMeta,
  ) {
    const insertObj = extractProps(extension, [
      'fk_user_id',
      'extension_id',
      'title',
      'kv_store',
      'meta',
      'order',
    ]);

    // Replay-only: preserve sandbox / undo-redo entity ID for idempotent merge.
    if (isReplay() && extension.id) {
      insertObj.id = extension.id;
    }

    if (insertObj.order === null || insertObj.order === undefined) {
      insertObj.order = await ncMeta.metaGetNextOrder(MetaTable.EXTENSIONS, {
        base_id: context.base_id,
      });
    }

    const { id } = await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.EXTENSIONS,
      prepareForDb(insertObj, ['kv_store', 'meta']),
    );

    await NocoCache.incrHashField(
      'root',
      `${CacheScope.RESOURCE_STATS}:workspace:${context.workspace_id}`,
      PlanLimitTypes.LIMIT_EXTENSION_PER_WORKSPACE,
      1,
    );

    return this.get(context, id, false, ncMeta).then(async (res) => {
      await NocoCache.appendToList(
        context,
        CacheScope.EXTENSION,
        [context.base_id],
        `${CacheScope.EXTENSION}:${id}`,
      );
	logger.debug(`<<< Exiting insert(context=${context},extension=${extension},ncMeta=${ncMeta})`);
      return res;
    });
  }

  public static async update(
    context: NcContext,
    extensionId: string,
    extension: Partial<Extension>,
    ncMeta = Noco.ncMeta,
  ) {
    const updateObj = extractProps(extension, [
      'fk_user_id',
      'extension_id',
      'title',
      'kv_store',
      'meta',
      'order',
    ]);

    // set meta
    await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.EXTENSIONS,
      prepareForDb(updateObj, ['kv_store', 'meta']),
      extensionId,
    );

    await NocoCache.update(
      context,
      `${CacheScope.EXTENSION}:${extensionId}`,
      prepareForResponse(updateObj, ['kv_store', 'meta']),
    );

	logger.debug(`<<< Exiting update(context=${context},extensionId=${extensionId},extension=${extension},ncMeta=${ncMeta})`);
    return this.get(context, extensionId, false, ncMeta);
  }

  static async softDelete(
    context: NcContext,
    extensionId: string,
    deleted: boolean,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering softDelete(context=${context},extensionId=${extensionId},deleted=${deleted},ncMeta=${ncMeta})`);
    await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.EXTENSIONS,
      { deleted },
      extensionId,
    );

    await NocoCache.update(context, `${CacheScope.EXTENSION}:${extensionId}`, {
      deleted,
    });

	logger.debug(`<<< Exiting softDelete(context=${context},extensionId=${extensionId},deleted=${deleted},ncMeta=${ncMeta})`);
    // Adjust workspace resource stats cache: -1 on trash, +1 on restore
    await NocoCache.incrHashField(
      'root',
      `${CacheScope.RESOURCE_STATS}:workspace:${context.workspace_id}`,
      PlanLimitTypes.LIMIT_EXTENSION_PER_WORKSPACE,
      deleted ? -1 : 1,
    );
  }

  static async delete(
    context: NcContext,
    extensionId: any,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering delete(context=${context},extensionId=${extensionId},ncMeta=${ncMeta})`);
    const res = await ncMeta.metaDelete(
      context.workspace_id,
      context.base_id,
      MetaTable.EXTENSIONS,
      extensionId,
    );

    await NocoCache.deepDel(
      context,
      `${CacheScope.EXTENSION}:${extensionId}`,
      CacheDelDirection.CHILD_TO_PARENT,
    );

    await NocoCache.incrHashField(
      'root',
      `${CacheScope.RESOURCE_STATS}:workspace:${context.workspace_id}`,
      PlanLimitTypes.LIMIT_EXTENSION_PER_WORKSPACE,
      -1,
    );

	logger.debug(`<<< Exiting delete(context=${context},extensionId=${extensionId},ncMeta=${ncMeta})`);
    return res;
  }

  static async deleteByBaseId(
    context: NcContext,
    baseId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering deleteByBaseId(context=${context},baseId=${baseId},ncMeta=${ncMeta})`);
    await ncMeta.metaDelete(
      context.workspace_id,
      context.base_id,
      MetaTable.EXTENSIONS,
      {
        base_id: baseId,
      },
    );

	logger.debug(`<<< Exiting deleteByBaseId(context=${context},baseId=${baseId},ncMeta=${ncMeta})`);
    // clear cache
    await NocoCache.deepDel(
      context,
      `${CacheScope.EXTENSION}:${baseId}:list`,
      CacheDelDirection.PARENT_TO_CHILD,
    );
  }
}
