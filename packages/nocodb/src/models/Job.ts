import type { NcContext } from '~/interface/config';
import type { Condition } from '~/db/CustomKnex';
import Noco from '~/Noco';
import {
  CacheDelDirection,
  CacheGetType,
  CacheScope,
  MetaTable,
} from '~/utils/globals';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');
import { extractProps } from '~/helpers/extractProps';
import { prepareForDb, prepareForResponse } from '~/utils/modelUtils';

export default class Job {
  id: string;
  job: string;
  status: string;
  result: string;
  fk_user_id: string;
  fk_workspace_id: string;
  base_id: string;
  created_at: Date;
  updated_at: Date;

  constructor(data: Partial<Job>) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async insert(
    context: NcContext,
    jobObj: Partial<Job>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(context=${context},jobObj=${jobObj},ncMeta=${ncMeta})`);
    const insertObj = extractProps(jobObj, [
      'id',
      'job',
      'status',
      'result',
      'fk_user_id',
    ]);

    const { id } = await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.JOBS,
      insertObj,
    );

	logger.debug(`<<< Exiting insert(context=${context},jobObj=${jobObj},ncMeta=${ncMeta})`);
    return this.get(context, id, ncMeta);
  }

  public static async update(
    context: NcContext,
    jobId: string,
    jobObj: Partial<Job>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering update(context=${context},jobId=${jobId},jobObj=${jobObj},ncMeta=${ncMeta})`);
    const updateObj = extractProps(jobObj, ['status', 'result']);

    const res = await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.JOBS,
      prepareForDb(updateObj, 'result'),
      jobId,
    );

    await NocoCache.update(
      'root',
      `${CacheScope.JOBS}:${jobId}`,
      prepareForResponse(updateObj, 'result'),
    );

	logger.debug(`<<< Exiting update(context=${context},jobId=${jobId},jobObj=${jobObj},ncMeta=${ncMeta})`);
    return res;
  }

  public static async delete(
    context: NcContext,
    jobId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering delete(context=${context},jobId=${jobId},ncMeta=${ncMeta})`);
    await ncMeta.metaDelete(
      context.workspace_id,
      context.base_id,
      MetaTable.JOBS,
      jobId,
    );
	logger.debug(`<<< Exiting delete(context=${context},jobId=${jobId},ncMeta=${ncMeta})`);

    await NocoCache.deepDel(
      'root',
      `${CacheScope.JOBS}:${jobId}`,
      CacheDelDirection.CHILD_TO_PARENT,
    );
  }

  public static async get(context: NcContext, id: any, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering get(context=${context},id=${id},ncMeta=${ncMeta})`);
    let jobData =
      id &&
      (await NocoCache.get(
        'root',
        `${CacheScope.JOBS}:${id}`,
        CacheGetType.TYPE_OBJECT,
      ));

    if (!jobData) {
      jobData = await ncMeta.metaGet2(
        context.workspace_id,
        context.base_id,
        MetaTable.JOBS,
        id,
      );

      jobData = prepareForResponse(jobData, 'result');

      await NocoCache.set('root', `${CacheScope.JOBS}:${id}`, jobData);
    }

	logger.debug(`<<< Exiting get(context=${context},id=${id},ncMeta=${ncMeta})`);
    return jobData && new Job(jobData);
  }

  public static async list(
    context: NcContext,
    opts: {
      condition?: Record<string, string>;
      xcCondition?: Condition;
    },
    ncMeta = Noco.ncMeta,
  ): Promise<Job[]> {
    const jobList = await ncMeta.metaList2(
      context.workspace_id,
      context.base_id,
      MetaTable.JOBS,
      opts,
    );

    return jobList.map((job) => {
	logger.debug(`>>> Entering list(context=${context},opts=${opts},ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting list(context=${context},opts=${opts},ncMeta=${ncMeta})`);
      return new Job(prepareForResponse(job, 'result'));
    });
  }
}
