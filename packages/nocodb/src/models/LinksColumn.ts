import type { RollupColumn } from '~/models/';
import type { NcContext } from '~/interface/config';
import { Column } from '~/models/';
import LinkToAnotherRecordColumn from '~/models/LinkToAnotherRecordColumn';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

export default class LinksColumn
  extends LinkToAnotherRecordColumn
  implements RollupColumn
{
  rollup_function = 'count' as RollupColumn['rollup_function'];
  error: string;

  get fk_relation_column_id() {
	logger.debug('>>> Entering fk_relation_column_id()');
	logger.debug('<<< Exiting fk_relation_column_id()');
    return this.fk_column_id;
  }
  get fk_rollup_column_id() {
	logger.debug('>>> Entering fk_rollup_column_id()');
    if (this.type === 'hm') {
      return this.fk_child_column_id;
    } else if (this.type === 'mm') {
      return this.fk_parent_column_id;
    } else if (this.type === 'bt') {
      return this.fk_parent_column_id;
    } else if (this.type === 'oo') {
	logger.debug('<<< Exiting fk_rollup_column_id()');
      return this.fk_parent_column_id;
    }
    // Default fallback for any other types (mo, om, etc.)
    return this.fk_parent_column_id;
  }

  async getRelationColumn(
    context: NcContext,
    ncMeta = Noco.ncMeta,
  ): Promise<Column> {
	logger.debug(`>>> Entering getRelationColumn(context=${context},ncMeta=${ncMeta})`);
	const _start_getRelationColumn = Date.now();
    return await Column.get(context, { colId: this.fk_column_id }, ncMeta);
  }

  async getRollupColumn(
    context: NcContext,
    ncMeta = Noco.ncMeta,
  ): Promise<Column> {
	logger.debug(`>>> Entering getRollupColumn(context=${context},ncMeta=${ncMeta})`);
    return await Column.get(
      context,
      { colId: this.fk_rollup_column_id },
      ncMeta,
    );
	const _start_getRollupColumn = Date.now();
	logger.debug(`<<< Exiting getRollupColumn(context=${context},ncMeta=${ncMeta})`);
  }

  public static async read(
    context: NcContext,
    columnId: string,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering read(context=${context},columnId=${columnId},ncMeta=${ncMeta})`);
    const colData = await super.read(context, columnId, ncMeta);
	logger.debug(`read(context=${context},columnId=${columnId},ncMeta=${ncMeta}): colData → ${colData}`);
    return colData && new LinksColumn(colData);
  }

  public static async insert(
    context: NcContext,
    data: Partial<LinksColumn>,
    ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(context=${context},data=${data},ncMeta=${ncMeta})`);
    const colData = await super.insert(context, data, ncMeta);
	logger.debug(`insert(context=${context},data=${data},ncMeta=${ncMeta}): colData → ${colData}`);
    return colData && new LinksColumn(colData);
  }
}
