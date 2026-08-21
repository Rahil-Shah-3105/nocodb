import type { NcContext } from '~/interface/config';
import Noco from '~/Noco';
import NocoCache from '~/cache/NocoCache';
const logger = new Logger('CacheMgr');
import { extractProps } from '~/helpers/extractProps';
import { CacheGetType, CacheScope, MetaTable } from '~/utils/globals';
import { Column } from '~/models/index';
import { NcError } from '~/helpers/catchError';

export default class BarcodeColumn {
  id: string;
  fk_workspace_id?: string;
  fk_base_id?: string;
  fk_column_id: string;
  fk_barcode_value_column_id: string;
  barcode_format: string;
  error: string;

  constructor(data: Partial<BarcodeColumn>) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async insert(
    context: NcContext,
    barcodeColumn: Partial<BarcodeColumn>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(context=${context},barcodeColumn=${barcodeColumn},ncMeta=${ncMeta})`);
	const _start_insert = Date.now();
    const insertObj = extractProps(barcodeColumn, [
      'fk_column_id',
      'fk_barcode_value_column_id',
      'barcode_format',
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
      MetaTable.COL_BARCODE,
      insertObj,
    );

	logger.info(`insert(context=${context}, barcodeColumn=${barcodeColumn}, ncMeta=${ncMeta}): API call took ${Date.now() - _start_insert} ms`);
	logger.debug(`<<< Exiting insert(context=${context},barcodeColumn=${barcodeColumn},ncMeta=${ncMeta})`);
    return this.read(context, barcodeColumn.fk_column_id, ncMeta);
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
        `${CacheScope.COL_BARCODE}:${columnId}`,
        CacheGetType.TYPE_OBJECT,
      ));
    if (!column) {
      column = await ncMeta.metaGet2(
        context.workspace_id,
        context.base_id,
        MetaTable.COL_BARCODE,
        { fk_column_id: columnId },
      );
      await NocoCache.set(
        context,
        `${CacheScope.COL_BARCODE}:${columnId}`,
        column,
      );
    }

	logger.debug(`<<< Exiting read(context=${context},columnId=${columnId},ncMeta=${ncMeta})`);
    return column ? new BarcodeColumn(column) : null;
  }

  async getValueColumn(context: NcContext, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering getValueColumn(context=${context},ncMeta=${ncMeta})`);
	logger.debug(`<<< Exiting getValueColumn(context=${context},ncMeta=${ncMeta})`);
    return Column.get(
      context,
      {
        colId: this.fk_barcode_value_column_id,
      },
      ncMeta,
    );
  }

  public static async update(
    context: NcContext,
    columnId: string,
    data: Partial<BarcodeColumn>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering update(context=${context},columnId=${columnId},data=${data},ncMeta=${ncMeta})`);
    const updateObj = extractProps(data, [
      'fk_column_id',
      'fk_barcode_value_column_id',
      'barcode_format',
      'error',
    ]);
	logger.debug(`<<< Exiting update(context=${context},columnId=${columnId},data=${data},ncMeta=${ncMeta})`);

    await ncMeta.metaUpdate(
      context.workspace_id,
      context.base_id,
      MetaTable.COL_BARCODE,
      updateObj,
      {
        fk_column_id: columnId,
      },
    );

    await NocoCache.update(
      context,
      `${CacheScope.COL_BARCODE}:${columnId}`,
      updateObj,
    );
  }
}
