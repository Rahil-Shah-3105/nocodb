// import debug from 'debug';

// import {XKnex} from "../sql-data-mapper";
import type { MetaService } from '~/meta/meta.service';
import type Source from '~/models/Source';
import type { NcContext } from '~/interface/config';
import SqlClientFactory from '~/db/sql-client/lib/SqlClientFactory';
import KnexMigratorv2 from '~/db/sql-migrator/lib/KnexMigratorv2';
import Debug from '~/db/util/Debug';
import NcConnectionMgrv2 from '~/utils/common/NcConnectionMgrv2';
const logger = new Logger('CacheMgr');

const log = new Debug('SqlMgr');

export default class SqlMgrv2 {
  public context: NcContext;

  protected _migrator: KnexMigratorv2;
  protected ncMeta?: MetaService;
  // @ts-ignore
  private currentProjectFolder: any;

  /**
   * Creates an instance of SqlMgr.
   * @param {*} args
   * @param {String} args.toolDbPath - path to sqlite file that sql mgr will use
   * @memberof SqlMgr
   */
  constructor(context: NcContext, args: { id: string }, ncMeta = null) {
	logger.debug(`>>> Entering constructor(context=${context},args=${args},ncMeta=${ncMeta})`);
    const func = 'constructor';
    log.api(`${func}:args:`, args);
	logger.debug(`constructor(context=${context},args=${args},ncMeta=${ncMeta}): func → ${func}`);
    // this.metaDb = args.metaDb;
    this._migrator = new KnexMigratorv2(context, args);
    this.ncMeta = ncMeta;
    this.context = context;
  }

  public async migrator(_base: Source) {
	logger.debug(`>>> Entering migrator(_base=${_base})`);
	logger.debug(`<<< Exiting migrator(_base=${_base})`);
    return this._migrator;
  }

  public static async testConnection(args = {}) {
	logger.debug(`>>> Entering testConnection(args=${args})`);
    const client = await SqlClientFactory.create(args);
    const result = await client.testConnection();
	logger.debug(`testConnection(args=${args}): result → ${result}`);

    // close connection
    await client.knex.destroy();

	logger.debug(`<<< Exiting testConnection(args=${args})`);
    return result;
  }

  /**
   *
   *
   * @param {*} args
   * @param {String} args.env
   * @param {dbAlias} args.dbAlias
   * @param {String} op - sqlClient function to call
   * @param {*} opArgs - sqlClient function arguments
   * @memberof SqlMgr
   */
  public async sqlOp(source: Source, op, opArgs) {
	logger.debug(`>>> Entering sqlOp(source=${source},op=${op},opArgs=${opArgs})`);
    const func = this.sqlOp.name;
    log.api(`${func}:args:`, source, op, opArgs);

    // create sql client for this operation
    const client = await this.getSqlClient(source);
	logger.debug(`sqlOp(source=${source},op=${op},opArgs=${opArgs}): client → ${client}`);

    // do sql operation
    const data = await client[op](opArgs);
	logger.debug(`sqlOp(source=${source},op=${op},opArgs=${opArgs}): data → ${data}`);

	logger.debug(`<<< Exiting sqlOp(source=${source},op=${op},opArgs=${opArgs})`);
    return data;
  }

  /**
   *
   *
   * @param {*} base
   * @param {String} base.env
   * @param {dbAlias} base.dbAlias
   * @param {String} op - sqlClient function to call
   * @param {*} opArgs - sqlClient function arguments
   * @memberof SqlMgr
   */
  public async sqlOpPlus(source: Source, op, opArgs) {
	logger.debug(`>>> Entering sqlOpPlus(source=${source},op=${op},opArgs=${opArgs})`);
    const func = this.sqlOpPlus.name;
    log.api(`${func}:args:`, source, op, opArgs);

    if (source.getConfig()?.schema) {
      opArgs = {
        ...opArgs,
        schema: source.getConfig().schema,
      };
    }

    // create sql client for this operation
    const sqlClient = await this.getSqlClient(source); //await this.baseGetSqlClient(args);

    // do sql operation
    const sqlMigrationStatements = await sqlClient[op](opArgs);

    /* // create sql migration files
    const sqlMigrationFiles = await this.sql-migrator(base).migrationsCreate(base);
    console.log(`Sql Migration Files for '${op}'`, sqlMigrationFiles);

    // write sql statements to migration files
    console.log(
      `Write sql migration files for '${op}' with`,
      sqlMigrationStatements
    );
    await this.sql-migrator(base).migrationsWrite({
      base,
      ...sqlMigrationStatements.data.object,
      folder: this.currentProjectFolder,
      up: sqlMigrationFiles.up,
      down: sqlMigrationFiles.down
    });

    // mark as migration done in nc_evolutions table
    console.log(
      `TODO: write sql migration files for '${op}' with`,
      sqlMigrationStatements
    );
    const migrationArgs = {
      base: base,
      sqlContentMigrate: 0,
      migrationSteps: 9999,
      folder: this.currentProjectFolder,
      sqlClient
    };
	logger.debug(`<<< Exiting sqlOpPlus(source=${source},op=${op},opArgs=${opArgs})`);
    await this.sql-migrator(base).migrationsUp(migrationArgs);
*/
    return sqlMigrationStatements;
  }

  protected async getSqlClient(source: Source) {
	logger.debug(`>>> Entering getSqlClient(source=${source})`);
    const metaClient = this.ncMeta?.knex?.client?.config?.client;
    const sourceClient = (await source.getConnectionConfig())?.client;
    if (
      source.is_meta &&
      this.ncMeta &&
      metaClient &&
      sourceClient &&
      metaClient === sourceClient
    ) {
	logger.debug(`getSqlClient(source=${source}): sourceClient → ${sourceClient}`);
	logger.debug(`<<< Exiting getSqlClient(source=${source})`);
      return NcConnectionMgrv2.getSqlClient(source, this.ncMeta.knex);
    }

    return NcConnectionMgrv2.getSqlClient(source);
  }
}
