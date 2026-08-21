import type { LookupType } from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import Column from '~/models/Column';
import Noco from '~/Noco';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');
import { extractProps } from '~/helpers/extractProps';
import { CacheGetType, CacheScope, MetaTable } from '~/utils/globals';

export default class LookupColumn implements LookupType {
  fk_relation_column_id: string;
  fk_lookup_column_id: string;
  fk_column_id: string;
  error: string;

  constructor(data: Partial<LookupColumn>) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public async getRelationColumn(context: NcContext): Promise<Column> {
	logger.debug(`>>> Entering getRelationColumn(context=${context})`);
	logger.info(`getRelationColumn(context=${context}): API call took ${Date.now() - _start_getRelationColumn} ms`);
    return await Column.get(context, {
      colId: this.fk_relation_column_id,
    });
  }

  public async getLookupColumn(context: NcContext): Promise<Column> {
	logger.debug(`>>> Entering getLookupColumn(context=${context})`);
	logger.debug(`<<< Exiting getLookupColumn(context=${context})`);
    return await Column.get(context, {
      colId: this.fk_lookup_column_id,
    });
  }

  public static async insert(
    context: NcContext,
    data: Partial<LookupColumn>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(context=${context},data=${data},ncMeta=${ncMeta})`);
    const insertObj = extractProps(data, [
      'fk_column_id',
      'fk_relation_column_id',
      'fk_lookup_column_id',
      'error',
    ]);

    await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.COL_LOOKUP,
      insertObj,
    );

    return this.read(context, data.fk_column_id, ncMeta).then(
      async (lookupColumn) => {
		logger.debug(`<<< Exiting insert(context=${context},data=${data},ncMeta=${ncMeta})`);
        await NocoCache.appendToList(
          context,
          CacheScope.COL_LOOKUP,
          [data.fk_lookup_column_id],
          `${CacheScope.COL_LOOKUP}:${data.fk_column_id}`,
        );

        await NocoCache.appendToList(
          context,
          CacheScope.COL_LOOKUP,
          [data.fk_relation_column_id],
          `${CacheScope.COL_LOOKUP}:${data.fk_column_id}`,
        );

		logger.debug(`>>> Entering read(context=${context},columnId=${columnId},ncMeta=${ncMeta})`);
		logger.debug(`<<< Exiting read(context=${context},columnId=${columnId},ncMeta=${ncMeta})`);
        return lookupColumn;
      },
    );
  }

  public static async read(
    context: NcContext,
    columnId: string,
    ncMeta = Noco.ncMeta,
  ) {
    let colData =
      columnId &&
      (await NocoCache.get(
        context,
        `${CacheScope.COL_LOOKUP}:${columnId}`,
        CacheGetType.TYPE_OBJECT,
      ));
    if (!colData) {
      colData = await ncMeta.metaGet2(
        context.workspace_id,
        context.base_id,
        MetaTable.COL_LOOKUP,
        { fk_column_id: columnId },
      );
      await NocoCache.set(
        context,
        `${CacheScope.COL_LOOKUP}:${columnId}`,
        colData,
      );
    }
    return colData ? new LookupColumn(colData) : null;
  }

  id: string;

  public static async update(
    context: NcContext,
    columnId: string,
    data: Partial<LookupColumn>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering update(context=${context},columnId=${columnId},data=${data},ncMeta=${ncMeta})`);
    const updateObj = extractProps(data, [
      'fk_column_id',
      'fk_relation_column_id',
      'fk_lookup_column_id',
      'error',
    ]);
	logger.debug(`<<< Exiting update(context=${context},columnId=${columnId},data=${data},ncMeta=${ncMeta})`);

    await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.COL_LOOKUP,
      updateObj,
      {
        fk_column_id: columnId,
      },
    );

    await NocoCache.update(
      context,
      `${CacheScope.COL_LOOKUP}:${columnId}`,
      updateObj,
    );
  }
}
