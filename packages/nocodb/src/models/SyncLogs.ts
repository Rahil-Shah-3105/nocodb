import type { NcContext } from '~/interface/config';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { extractProps } from '~/helpers/extractProps';
import { MetaTable } from '~/utils/globals';

export default class SyncLogs {
  id?: string;
  fk_workspace_id?: string;
  base_id?: string;
  fk_sync_source_id?: string;
  time_taken?: string;
  status?: string;
  status_details?: string;

  constructor(syncLog: Partial<SyncLogs>) {
	logger.debug(`>>> Entering constructor(syncLog=${syncLog})`);
    Object.assign(this, syncLog);
	logger.debug(`<<< Exiting constructor(syncLog=${syncLog})`);
  }

  static async list(context: NcContext, baseId: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering list(context=${context},baseId=${baseId},ncMeta=${ncMeta})`);
    const syncLogs = await ncMeta.metaList2(
      context.workspace_id,
      context.base_id,
      MetaTable.SYNC_LOGS,
      {
        condition: {
          base_id: baseId,
        },
        orderBy: {
          created_at: 'asc',
        },
      },
    );
	logger.debug(`<<< Exiting list(context=${context},baseId=${baseId},ncMeta=${ncMeta})`);
    return syncLogs?.map((h) => new SyncLogs(h));
  }

  public static async insert(
    context: NcContext,
    syncLog: Partial<SyncLogs>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(context=${context},syncLog=${syncLog},ncMeta=${ncMeta})`);
    const insertObj = extractProps(syncLog, [
      'base_id',
      'fk_sync_source_id',
      'time_taken',
      'status',
      'status_details',
    ]);

    const { id } = await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.SYNC_LOGS,
      insertObj,
    );
	logger.debug(`<<< Exiting insert(context=${context},syncLog=${syncLog},ncMeta=${ncMeta})`);
    return new SyncLogs({ ...insertObj, id });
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
      MetaTable.SYNC_LOGS,
      {
        base_id: baseId,
      },
    );
  }
}
