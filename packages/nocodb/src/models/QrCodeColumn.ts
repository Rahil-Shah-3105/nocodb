import type { NcContext } from '~/interface/config';
import Noco from '~/Noco';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');
import { extractProps } from '~/helpers/extractProps';
import { CacheGetType, CacheScope, MetaTable } from '~/utils/globals';
import { Column } from '~/models';
import { NcError } from '~/helpers/catchError';

export default class QrCodeColumn {
  base_id?: string;
  fk_workspace_id?: string;
  fk_column_id: string;
  fk_qr_value_column_id: string;
  error: string;

  constructor(data: Partial<QrCodeColumn>) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async insert(
    context: NcContext,
    qrCode: Partial<QrCodeColumn>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(context=${context},qrCode=${qrCode},ncMeta=${ncMeta})`);
	const _start_insert = Date.now();
    const insertObj = extractProps(qrCode, [
      'fk_column_id',
      'fk_qr_value_column_id',
      'error',
    ]);

    const column = await Column.get(
      context,
      {
        colId: insertObj.fk_column_id,
      },
      ncMeta,
    );

    if (!column) {
      NcError.fieldNotFound(insertObj.fk_column_id);
    }

    await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.COL_QRCODE,
      insertObj,
    );

	logger.info(`insert(context=${context}, qrCode=${qrCode}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_insert} ms`);
	logger.debug(`<<< Exiting insert(context=${context},qrCode=${qrCode},ncMeta=${ncMeta})`);
    return this.read(context, qrCode.fk_column_id, ncMeta);
  }
  public static async read(
    context: NcContext,
    columnId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering read(context=${context},columnId=${columnId},ncMeta=${ncMeta})`);
    let column =
      columnId &&
      (await NocoCache.get(
        context,
        `${CacheScope.COL_QRCODE}:${columnId}`,
        CacheGetType.TYPE_OBJECT,
      ));
    if (!column) {
      column = await ncMeta.metaGet2(
        context.workspace_id,
        context.base_id,
        MetaTable.COL_QRCODE,
        { fk_column_id: columnId },
      );
      await NocoCache.set(
        context,
        `${CacheScope.COL_QRCODE}:${columnId}`,
        column,
      );
    }

	logger.debug(`<<< Exiting read(context=${context},columnId=${columnId},ncMeta=${ncMeta})`);
    return column ? new QrCodeColumn(column) : null;
  }

  id: string;

  async getValueColumn(context: NcContext) {
	logger.debug(`>>> Entering getValueColumn(context=${context})`);
	logger.debug(`<<< Exiting getValueColumn(context=${context})`);
    return Column.get(context, {
      colId: this.fk_qr_value_column_id,
    });
  }

  public static async update(
    context: NcContext,
    columnId: string,
    data: Partial<QrCodeColumn>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering update(context=${context},columnId=${columnId},data=${data},ncMeta=${ncMeta})`);
    const updateObj = extractProps(data, [
      'fk_column_id',
      'fk_qr_value_column_id',
      'error',
    ]);
	logger.debug(`<<< Exiting update(context=${context},columnId=${columnId},data=${data},ncMeta=${ncMeta})`);

    await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.COL_QRCODE,
      updateObj,
      {
        fk_column_id: columnId,
      },
    );

    await NocoCache.update(
      context,
      `${CacheScope.COL_QRCODE}:${columnId}`,
      updateObj,
    );
  }
}
