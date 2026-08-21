import { Logger } from '@nestjs/common';
import { NcBaseError } from 'nocodb-sdk';
import type { NcContext } from '~/interface/config';
import { NcError } from '~/helpers/ncError';
import { MetaTable } from '~/cli';
import { extractProps } from '~/helpers/extractProps';
import Noco from '~/Noco';
import { isReplay } from '~/helpers/replayScope';

export interface IRowColorCondition {
  id: string;
  fk_view_id: string;
  fk_workspace_id?: string;
  base_id?: string;
  color: string;
  nc_order: number;
  is_set_as_background: boolean;
  type: string;
  fk_target_column_id?: string;
}
const logger = new Logger('RowColorCondition');
export default class RowColorCondition implements IRowColorCondition {
  id: string;
  fk_view_id: string;
  fk_workspace_id?: string;
  base_id?: string;
  color: string;
  nc_order: number;
  is_set_as_background: boolean;
  type: string;
  fk_target_column_id?: string;

  constructor(data: RowColorCondition) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  static async insert(
    context: NcContext,
    condition: Partial<IRowColorCondition>,
    ncMeta = Noco.ncMeta,
  ) {
    const insertObj = extractProps(condition, [
      'fk_view_id',
      'fk_workspace_id',
      'base_id',
      'color',
      'nc_order',
      'is_set_as_background',
      'type',
      'fk_target_column_id',
    ]) as Partial<IRowColorCondition>;

    if (isReplay() && condition.id) {
      (insertObj as Partial<IRowColorCondition> & { id?: string }).id =
        condition.id;
    }

    const row = await ncMeta.metaInsert2(
      context.workspace_id,
      context.base_id,
      MetaTable.ROW_COLOR_CONDITIONS,
      insertObj,
    );

	logger.debug(`<<< Exiting insert(context=${context},condition=${condition},ncMeta=${ncMeta})`);
    return new RowColorCondition(row);
  }

  static async getById(context: NcContext, id: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering getById(context=${context},id=${id},ncMeta=${ncMeta})`);
    const condition = await ncMeta.metaGet(
      context.workspace_id,
      context.base_id,
      MetaTable.ROW_COLOR_CONDITIONS,
      id,
    );
    if (condition) {
      return new RowColorCondition(condition);
    } else {
	logger.debug(`<<< Exiting getById(context=${context},id=${id},ncMeta=${ncMeta})`);
      return undefined;
    }
  }

  static async getByViewId(
    context: NcContext,
    fk_view_id: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering getByViewId(context=${context},fk_view_id=${fk_view_id},ncMeta=${ncMeta})`);
    return (
      await ncMeta.metaList2(
        context.workspace_id,
        context.base_id,
        MetaTable.ROW_COLOR_CONDITIONS,
        {
          condition: {
            fk_view_id,
          },
        },
      )
    ).map((row) => new RowColorCondition(row));
	logger.debug(`<<< Exiting getByViewId(context=${context},fk_view_id=${fk_view_id},ncMeta=${ncMeta})`);
  }

  static async delete(context: NcContext, id: string, ncMeta = Noco.ncMeta) {
	logger.debug(`>>> Entering delete(context=${context},id=${id},ncMeta=${ncMeta})`);
    const ncMetaTrans = await ncMeta.startTransaction();

	logger.debug(`delete(context=${context},id=${id},ncMeta=${ncMeta}): ncMetaTrans → ${ncMetaTrans}`);
    try {
      await ncMetaTrans.metaDelete(
        context.workspace_id,
        context.base_id,
        MetaTable.ROW_COLOR_CONDITIONS,
        {
          id: id,
        },
      );

      await ncMetaTrans.metaDelete(
        context.workspace_id,
        context.base_id,
        MetaTable.FILTER_EXP,
        {
          fk_row_color_condition_id: id,
        },
      );
      await ncMetaTrans.commit();
    } catch (ex) {
      await ncMetaTrans.rollback();
      if (ex instanceof NcError || ex instanceof NcBaseError) throw ex;
	logger.debug(`<<< Exiting delete(context=${context},id=${id},ncMeta=${ncMeta})`);
      logger.error('Failed to remove Row Colouring', ex);
      NcError.get(context).internalServerError(
        'Failed to remove Row Colouring',
      );
    }
  }
}
