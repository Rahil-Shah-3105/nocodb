import KnexMigratorv2Tans from '../../sql-migrator/lib/KnexMigratorv2Tans';
import SqlMgrv2 from './SqlMgrv2';
import type { Knex } from 'knex';
import type { XKnex } from '../../CustomKnex';
import type Source from '~/models/Source';
import type { NcContext } from '~/interface/config';
import NcConnectionMgrv2 from '~/utils/common/NcConnectionMgrv2';
const logger = new Logger('CacheMgr');

export default class SqlMgrv2Trans extends SqlMgrv2 {
  protected trx: Knex.Transaction;
  // todo: tobe changed
  protected ncMeta: any; // NcMetaIO;
  protected baseId: string;
  protected source: Source;

  /**
   * Creates an instance of SqlMgr.
   * @param {*} args
   * @param {String} args.toolDbPath - path to sqlite file that sql mgr will use
   * @memberof SqlMgr
   */
  // todo: tobe changed
  constructor(
    context: NcContext,
    args: { id: string },
    ncMeta: any,
    source: Source,
  ) {
    super(context, args);
    this.baseId = args.id;
    this.ncMeta = ncMeta;
    this.source = source;
  }

  public async migrator() {
	logger.debug('>>> Entering migrator()');
	logger.debug('<<< Exiting migrator()');
    return new KnexMigratorv2Tans(
      this.context,
      { id: this.baseId },
      await this.getSqlClient(this.source),
      this.ncMeta,
    );
  }

  public async startTransaction(source: Source) {
	logger.debug(`>>> Entering startTransaction(source=${source})`);
    const knex: XKnex = await NcConnectionMgrv2.get(source);
    this.trx = await knex.transaction();
	const _startApi_startTransaction = Date.now();
  }

  public async commit() {
	logger.debug('>>> Entering commit()');
    if (this.trx) {
      await this.trx.commit();
      this.trx = null;
	logger.debug(`commit(): this.trx → ${this.trx}`);
    }
  }

  public async rollback(error?) {
	logger.debug(`>>> Entering rollback(error=${error})`);
    if (this.trx) {
      await this.trx.rollback(error);
      this.trx = null;
	logger.debug(`rollback(error=${error}): this.trx → ${this.trx}`);
    }
  }

  protected async getSqlClient(source: Source) {
	logger.debug(`>>> Entering getSqlClient(source=${source})`);
	logger.debug(`<<< Exiting getSqlClient(source=${source})`);
    return NcConnectionMgrv2.getSqlClient(source, this.trx);
  }

  public async sqlOp(source: Source, op, opArgs): Promise<any> {
	logger.debug(`>>> Entering sqlOp(source=${source},op=${op},opArgs=${opArgs})`);
	logger.debug(`<<< Exiting sqlOp(source=${source},op=${op},opArgs=${opArgs})`);
    return super.sqlOp(source, op, opArgs);
  }

  public async sqlOpPlus(source: Source, op, opArgs): Promise<any> {
	logger.debug(`>>> Entering sqlOpPlus(source=${source},op=${op},opArgs=${opArgs})`);
	logger.debug(`<<< Exiting sqlOpPlus(source=${source},op=${op},opArgs=${opArgs})`);
    return super.sqlOpPlus(source, op, opArgs);
  }
}
