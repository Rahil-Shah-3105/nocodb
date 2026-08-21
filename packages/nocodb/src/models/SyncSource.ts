import type { NcContext } from '~/interface/config';
import User from '~/models/User';
import { NcError } from '~/helpers/catchError';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { extractProps } from '~/helpers/extractProps';
import { MetaTable } from '~/utils/globals';
import { isReplay } from '~/helpers/replayScope';

export default class SyncSource {
  id?: string;
  title?: string;
  type?: string;
  details?: any;
  deleted?: boolean;
  order?: number;
  fk_workspace_id?: string;
  base_id?: string;
  source_id?: string;
  fk_user_id?: string;

  constructor(syncSource: Partial<SyncSource>) {
	logger.debug(`>>> Entering constructor(syncSource=${syncSource})`);
    Object.assign(this, syncSource);
	logger.debug(`<<< Exiting constructor(syncSource=${syncSource})`);
  }

  public getUser(ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering getUser(ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting getUser(ncMeta=${ncMeta})`);
    return User.get(this.fk_user_id, ncMeta);
  }

  public static async get(
    context: NcContext,
    syncSourceId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering get(context=${context},syncSourceId=${syncSourceId},ncMeta=${ncMeta})`);
    const syncSource = await ncMeta.metaGet2(
      context.workspace_id,
      context.base_id,
      MetaTable.SYNC_SOURCE,
      syncSourceId,
    );
    if (!syncSource) return null;
    if (syncSource.details && typeof syncSource.details === 'string') {
      try {
        syncSource.details = JSON.parse(syncSource.details);
      } catch {}
	logger.error(`Exception in get(context=${context},syncSourceId=${syncSourceId},ncMeta=${ncMeta}): (no error binding)`);
    }
	logger.debug(`<<< Exiting get(context=${context},syncSourceId=${syncSourceId},ncMeta=${ncMeta})`);
    return new SyncSource(syncSource);
  }

  static async list(
    context: NcContext,
    baseId: string,
    sourceId?: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering list(context=${context},baseId=${baseId},sourceId=${sourceId},ncMeta=${ncMeta})`);
    const condition = sourceId
      ? { base_id: baseId, source_id: sourceId }
      : { base_id: baseId };
    const syncSources = await ncMeta.metaList2(
      context.workspace_id,
      context.base_id,
      MetaTable.SYNC_SOURCE,
      {
        condition,
        orderBy: {
          created_at: 'asc',
        },
      },
    );

    for (const syncSource of syncSources) {
      if (syncSource.details && typeof syncSource.details === 'string') {
        try {
          syncSource.details = JSON.parse(syncSource.details);
        } catch {}
		logger.error(`Exception in list(context=${context},baseId=${baseId},sourceId=${sourceId},ncMeta=${ncMeta}): (no error binding)`);
      }
    }
	logger.debug(`<<< Exiting list(context=${context},baseId=${baseId},sourceId=${sourceId},ncMeta=${ncMeta})`);
    return syncSources?.map((h) => new SyncSource(h));
  }

  public static async insert(
    context: NcContext,
    syncSource: Partial<SyncSource>,
    ncMeta = Noco.ncMeta,
  ) {
    const insertObj = extractProps(syncSource, [
      'title',
      'type',
      'details',
      'base_id',
      'source_id',
      'fk_user_id',
    ]);

    // Replay-only: preserve sandbox / undo-redo entity ID for idempotent merge.
    if (isReplay() && syncSource.id) {
      insertObj.id = syncSource.id;
    }

    if (insertObj.details && typeof insertObj.details === 'object') {
      insertObj.details = JSON.stringify(insertObj.details);
    }

    const { id } = await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.SYNC_SOURCE,
      insertObj,
    );

	logger.debug(`<<< Exiting insert(context=${context},syncSource=${syncSource},ncMeta=${ncMeta})`);
    return this.get(context, id, ncMeta);
  }

  public static async update(
    context: NcContext,
    syncSourceId: string,
    syncSource: Partial<SyncSource>,
    ncMeta = Noco.ncMeta,
  ) {
    const updateObj = extractProps(syncSource, [
      'id',
      'title',
      'type',
      'details',
      'deleted',
      'order',
      'base_id',
      'source_id',
    ]);

    if (updateObj.details && typeof updateObj.details === 'object') {
      updateObj.details = JSON.stringify(updateObj.details);
    }

    // set meta
    await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.SYNC_SOURCE,
      updateObj,
      syncSourceId,
    );

	logger.debug(`<<< Exiting update(context=${context},syncSourceId=${syncSourceId},syncSource=${syncSource},ncMeta=${ncMeta})`);
    return this.get(context, syncSourceId, ncMeta);
  }

  static async delete(
    context: NcContext,
    syncSourceId: any,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering delete(context=${context},syncSourceId=${syncSourceId},ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting delete(context=${context},syncSourceId=${syncSourceId},ncMeta=${ncMeta})`);
    return await ncMeta.metaDelete(
      context.workspace_id,
      context.base_id,
      MetaTable.SYNC_SOURCE,
      syncSourceId,
    );
  }

  static async deleteByUserId(userId: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering deleteByUserId(userId=${userId},ncMeta=${ncMeta})`);
    if (!userId) NcError.badRequest('User Id is required');

	logger.debug(`<<< Exiting deleteByUserId(userId=${userId},ncMeta=${ncMeta})`);
    return await ncMeta
      .knex(MetaTable.SYNC_SOURCE)
      .where({
        fk_user_id: userId,
      })
      .del();
  }
}
