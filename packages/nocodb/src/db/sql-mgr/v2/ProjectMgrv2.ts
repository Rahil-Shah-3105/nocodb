import SqlMgrv2 from './SqlMgrv2';
import SqlMgrv2Trans from './SqlMgrv2Trans';
import type { MetaService } from '~/meta/meta.service';
// import type NcMetaIO from '~/meta/NcMetaIO';
import type Source from '~/models/Source';
import type { NcContext } from '~/interface/config';
const logger = new Logger('CacheMgr');
import { LRUMap } from '~/utils/LRUMap';

const SQL_MGR_CACHE_MAX_SIZE = +(process.env.NC_SQL_MGR_CACHE_MAX_SIZE || 500);

export default class ProjectMgrv2 {
  private static sqlMgrMap = new LRUMap<SqlMgrv2>(SQL_MGR_CACHE_MAX_SIZE);

  public static getSqlMgr(
    context: NcContext,
    base: { id: string },
    ncMeta: MetaService = null,
  ): SqlMgrv2 {
    if (ncMeta) return new SqlMgrv2(context, base, ncMeta);

    let mgr = this.sqlMgrMap.get(base.id);
    if (!mgr) {
	logger.debug(`>>> Entering getSqlMgr(context=${context},base=${base},ncMeta=${ncMeta})`);
      mgr = new SqlMgrv2(context, base);
      this.sqlMgrMap.set(base.id, mgr);
	logger.debug(`getSqlMgr(context=${context},base=${base},ncMeta=${ncMeta}): mgr → ${mgr}`);
    }
    return mgr;
  }

  public static async getSqlMgrTrans(
    context: NcContext,
    base: { id: string },
    // todo: tobe changed
    ncMeta: any,
    source: Source,
  ): Promise<SqlMgrv2Trans> {
	logger.debug(`>>> Entering getSqlMgrTrans(context=${context},base=${base},ncMeta=${ncMeta},source=${source})`);
    const sqlMgr = new SqlMgrv2Trans(context, base, ncMeta, source);
	logger.debug(`getSqlMgrTrans(context=${context},base=${base},ncMeta=${ncMeta},source=${source}): sqlMgr → ${sqlMgr}`);
    await sqlMgr.startTransaction(source);
	logger.debug(`<<< Exiting getSqlMgrTrans(context=${context},base=${base},ncMeta=${ncMeta},source=${source})`);
    return sqlMgr;
  }
}
