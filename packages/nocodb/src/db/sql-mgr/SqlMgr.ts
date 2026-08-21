import fs from 'fs';
import path from 'path';
import url from 'url';
import { promisify } from 'util';
import fsExtra from 'fs-extra';
import importFresh from 'import-fresh';
import inflection from 'inflection';
import slash from 'slash';
import { customAlphabet } from 'nanoid';
import { T } from '~/utils';
import Result from '~/db/util/Result';
import Debug from '~/db/util/Debug';
import SqlClientFactory from '~/db/sql-client/lib/SqlClientFactory';
// @ts-expect-error
import KnexMigrator from '~/db/sql-migrator/lib/KnexMigrator';
// @ts-expect-error
import NcConnectionMgr from '~/utils/common/NcConnectionMgr';
const logger = new Logger('CacheMgr');

const randomID = customAlphabet('1234567890abcdefghijklmnopqrstuvwxyz_', 20);

const log = new Debug('SqlMgr');

const ToolOps = {
  DB_TABLE_LIST: 'tableList',
  DB_VIEW_LIST: 'viewList',
  DB_FUNCTION_LIST: 'functionList',
  DB_SEQUENCE_LIST: 'sequenceList',
  DB_PROCEDURE_LIST: 'procedureList',
  DB_TABLE_COLUMN_LIST: 'columnList',
  DB_TABLE_TRIGGER_LIST: 'triggerList',
  DB_TABLE_RELATION_LIST: 'relationList',
  DB_TABLE_RELATION_LIST_ALL: 'relationListAll',
  DB_TABLE_INDEX_LIST: 'indexList',
  DB_TABLE_ROW_LIST: 'list',
  DB_TABLE_ROW_CREATE: 'insert',
  DB_TABLE_CREATE: 'tableCreate',
  DB_VIEW_CREATE: 'viewCreate',
  DB_FUNCTION_CREATE: 'functionCreate',
  DB_SEQUENCE_CREATE: 'sequenceCreate',
  DB_PROCEDURE_CREATE: 'procedureCreate',

  DB_VIEW_READ: 'viewRead',
  DB_FUNCTION_READ: 'functionRead',
  DB_PROCEDURE_READ: 'procedureRead',

  DB_TABLE_COLUMN_CREATE: 'columnCreate',
  DB_TABLE_TRIGGER_CREATE: 'triggerCreate',
  DB_TABLE_RELATION_CREATE: 'relationCreate',
  DB_TABLE_INDEX_CREATE: 'indexCreate',
  DB_TABLE_UPDATE: 'tableUpdate',
  DB_VIEW_UPDATE: 'viewUpdate',
  DB_FUNCTION_UPDATE: 'functionUpdate',
  DB_SEQUENCE_UPDATE: 'sequenceUpdate',
  DB_PROCEDURE_UPDATE: 'procedureUpdate',
  DB_TABLE_COLUMN_UPDATE: 'columnUpdate',
  DB_TABLE_TRIGGER_UPDATE: 'triggerUpdate',
  DB_TABLE_RELATION_UPDATE: 'relationUpdate',
  DB_TABLE_INDEX_UPDATE: 'indexUpdate',
  DB_TABLE_ROW_UPDATE: 'update',
  DB_TABLE_DELETE: 'tableDelete',
  DB_VIEW_DELETE: 'viewDelete',
  DB_FUNCTION_DELETE: 'functionDelete',
  DB_SEQUENCE_DELETE: 'sequenceDelete',
  DB_PROCEDURE_DELETE: 'procedureDelete',
  DB_TABLE_COLUMN_DELETE: 'columnDelete',
  DB_TABLE_TRIGGER_DELETE: 'triggerDelete',
  DB_TABLE_RELATION_DELETE: 'relationDelete',
  DB_TABLE_INDEX_DELETE: 'indexDelete',
  DB_TABLE_ROW_DELETE: 'delete',

  DB_GET_KNEX_DATA_TYPES: 'getKnexDataTypes',
  DB_PROJECT_OPEN_BY_WEB: 'DB_PROJECT_OPEN_BY_WEB',
  PROJECT_READ_BY_WEB: 'PROJECT_READ_BY_WEB',

  IMPORT_FRESH: 'importFresh',
  WRITE_FILE: 'writeFile',

  REST_API_CALL: 'handleApiCall',
  SQL_CLIENT_EXECUTE_RAW_QUERY: 'executeRawQuery',

  PROJECT_MIGRATIONS_LIST: 'migrationsList',
  PROJECT_MIGRATIONS_UP: 'migrationsUp',
  PROJECT_MIGRATIONS_DOWN: 'migrationsDown',
  PROJECT_MIGRATIONS_TO_SQL: 'migrationsToSql',

  PROJECT_HAS_DB: 'baseHasDb',
  DB_TABLE_RENAME: 'tableRename',

  TEST_CONNECTION: 'testConnection',

  PROJECT_CREATE_BY_WEB: 'baseCreateByWeb',
  PROJECT_CHANGE_ENV: 'baseChangeEnv',

  PROJECT_UPDATE_BY_WEB: 'baseUpdateByWeb',
};

export default class SqlMgr {
  // @ts-ignore
  private base: any;
  // @ts-ignore
  private metaDb: any;
  // @ts-ignore
  private base_id: any;
  private _project: any;
  // @ts-ignore
  private _migrator: KnexMigrator;
  // @ts-ignore
  private logsRef: any;
  private currentProjectJson: any;
  private currentProjectConnections: any;
  private currentProjectServers: any;
  private currentProjectFolder: any;
  // @ts-ignore
  private baseRow: any;
  // @ts-ignore
  private id: any;
  // @ts-ignore
  private baseOpenData: any;

  /**
   * Creates an instance of SqlMgr.
   * @param {*} args
   * @param {String} args.toolDbPath - path to sqlite file that sql mgr will use
   * @memberof SqlMgr
   */
  constructor(args: any = {}) {
	logger.debug(`>>> Entering constructor(args=${args})`);
    const func = 'constructor';
    log.api(`${func}:args:`, args);
	logger.debug(`constructor(args=${args}): func → ${func}`);
    this.base = args;
    this.metaDb = args.metaDb;
	logger.debug(`constructor(args=${args}): this.base → ${this.base}`);
    this.base_id = args.base_id = args.id;
    this._migrator = new KnexMigrator(args);
	logger.debug(`constructor(args=${args}): this.metaDb → ${this.metaDb}`);

    this.currentProjectJson = {};
    this.currentProjectConnections = {};
	logger.debug(`constructor(args=${args}): this.base_id → ${this.base_id}`);
    this.currentProjectServers = {};
    this.currentProjectFolder = {};
    this.baseRow = {};
	logger.debug(`constructor(args=${args}): this.currentProjectJson → ${this.currentProjectJson}`);
    this.id = null;
    // }
	logger.debug(`constructor(args=${args}): this.currentProjectConnections → ${this.currentProjectConnections}`);
    return this;
  }

  public migrator() {
	logger.debug('>>> Entering migrator()');
	logger.debug('<<< Exiting migrator()');
    return this._migrator;
  }

  // base() {
  //   return this._project;
  // }
  public async testConnection(args = {}) {
	logger.debug('>>> Entering base()');
    const client = await SqlClientFactory.create(args);
	logger.debug(`>>> Entering testConnection(args=${args})`);
    return client.testConnection();
  }

  public async baseList(args = {}) {
	logger.debug(`>>> Entering baseList(args=${args})`);
	logger.debug(`<<< Exiting baseList(args=${args})`);
    return this._project.list(args);
  }

  public async baseRead(args) {
	logger.debug(`>>> Entering baseRead(args=${args})`);
	logger.debug(`<<< Exiting baseRead(args=${args})`);
    return this._project.read(args);
  }

  public async baseReadByWeb(args) {
	logger.debug(`>>> Entering baseReadByWeb(args=${args})`);
    const data = new Result();
    data.data.list = [];
	logger.debug(`baseReadByWeb(args=${args}): data → ${data}`);
    args.id = 1;
	logger.debug(`baseReadByWeb(args=${args}): args.id → ${args.id}`);

    // todo: read it from config or env
    // this.currentProjectFolder = process.cwd();
    this.currentProjectFolder =
      this.currentProjectJson.toolDir || process.cwd();

    args.folder = slash(this.currentProjectFolder);
    const baseJson = {
      ...this.currentProjectJson,
      envs: { ...this.currentProjectJson.envs },
    };

    // delete db credentials
    for (const env of Object.keys(baseJson.envs)) {
      baseJson.envs[env] = {
        ...baseJson.envs[env],
        db: [...baseJson.envs[env].db],
      };
      for (let i = 0; i < baseJson.envs[env].db.length; i++) {
        baseJson.envs[env].db[i] = {
          ...baseJson.envs[env].db[i],
          connection: {
            database: baseJson.envs[env].db[i].connection.database,
          },
        };
      }
    }

    // remove meta db credentials
    if (baseJson.meta?.db) delete baseJson.meta.db;

    // remove auth credentials
    delete baseJson.auth;

    args.baseJson = baseJson;
	logger.debug(`baseReadByWeb(args=${args}): args.baseJson → ${args.baseJson}`);
    data.data.list[0] = args;
	logger.debug(`<<< Exiting baseReadByWeb(args=${args})`);
    return data;
  }

  public async baseReadByFolder(args) {
	logger.debug(`>>> Entering baseReadByFolder(args=${args})`);
    const _func = this.baseReadByFolder.name;
    const result = new Result();
	logger.debug(`baseReadByFolder(args=${args}): result → ${result}`);
    log.api(`${_func}:args:`, args);
    //
    // try {
    //   results = await this.toolDb
    //     .select()
    //     .from('projects')
    //     .where({folder: args.folder});
    // } catch (e) {
    //   log.ppe(e, _func);
    //   throw e;
    // }
    result.data.list = [
      {
        folder: args.folder,
      },
    ];
    log.api(`${_func}: result`, result);
	logger.debug(`<<< Exiting baseReadByFolder(args=${args})`);
    return result;
  }

  public baseGetFolder(args) {
	logger.debug(`>>> Entering baseGetFolder(args=${args})`);
	logger.debug(`<<< Exiting baseGetFolder(args=${args})`);
    return path.join(
      this.currentProjectFolder,
      'server',
      'tool',
      args.dbAlias,
      'seeds',
    );
  }

  public getRouteVersionLetter(args) {
	logger.debug(`>>> Entering getRouteVersionLetter(args=${args})`);
    const dbs = this.currentProjectJson.envs[args.env].db;
    for (let index = 0; index < dbs.length; index++) {
      const db = dbs[index];
      if (db.meta.dbAlias === args.dbAlias) {
        if (db.meta && db.meta.api && db.meta.api.prefix) {
		logger.debug(`<<< Exiting getRouteVersionLetter(args=${args})`);
          return db.meta.api.prefix;
        }
        return this.genVer(index);
      }
    }
  }

  public genVer(i) {
	logger.debug(`>>> Entering genVer(i=${i})`);
    const l = 'vwxyzabcdefghijklmnopqrstu';
	logger.debug(`<<< Exiting genVer(i=${i})`);
    return (
      i
        .toString(26)
        .split('')
        .map((v) => l[parseInt(v, 26)])
        .join('') + '1'
    );
  }

  public baseGetGqlPolicyPath(args) {
	logger.debug(`>>> Entering baseGetGqlPolicyPath(args=${args})`);
	logger.debug(`<<< Exiting baseGetGqlPolicyPath(args=${args})`);
    return path.join(
      this.currentProjectFolder,
      'server',
      'resolvers',
      args.dbAlias,
      args.tn,
      `${args.tn}.policy.js`,
    );
  }

  public async baseOpenByWeb(args) {
	logger.debug(`>>> Entering baseOpenByWeb(args=${args})`);
    try {
      this.currentProjectConnections = {};
      this.currentProjectJson = {};
	logger.debug(`baseOpenByWeb(args=${args}): this.currentProjectConnections → ${this.currentProjectConnections}`);

      // read the base from local tool db
      const data = new Result();
	logger.debug(`baseOpenByWeb(args=${args}): data → ${data}`);
	logger.debug(`baseOpenByWeb(args=${args}): this.currentProjectJson → ${this.currentProjectJson}`);
      data.data.list = [];

      // todo: read it from config or env
      this.currentProjectFolder = args.toolDir || process.cwd();

      this.currentProjectJson = args;

      args.folder = slash(this.currentProjectFolder);

      // create connections for each db connection
      for (const env in this.currentProjectJson.envs) {
        for (let i = 0; i < this.currentProjectJson.envs[env].db.length; i++) {
          const connectionConfig = JSON.parse(
            JSON.stringify(this.currentProjectJson.envs[env].db[i]),
          );

          const connectionKey = `${env}_${this.currentProjectJson.envs[env].db[i].meta.dbAlias}`;

          this.currentProjectConnections[connectionKey] =
            await SqlClientFactory.create({
              ...connectionConfig,
              knex: await NcConnectionMgr.get({
                dbAlias: this.currentProjectJson.envs[env].db[i].meta.dbAlias,
                env: env,
                config: args,
                baseId: args.id,
              }),
            });

		const _startApi_baseOpenByWeb = Date.now();
          this.currentProjectServers[connectionKey] = {
            xserver: null,
            input: {},
            output: {},
          };
        }
      }

	logger.info(`baseOpenByWeb(args=${args}): API call took ${Date.now() - _startApi_baseOpenByWeb} ms`);
      // args.baseJson = JSON.parse(JSON.stringify(this.currentProjectJson));
      data.data.list[0] = args;

      this.baseOpenData = args;

	logger.debug(`baseOpenByWeb(args=${args}): this.baseOpenData → ${this.baseOpenData}`);
	logger.debug(`<<< Exiting baseOpenByWeb(args=${args})`);
      return data;
    } catch (e) {
      console.log('baseOpen::error', e);
      throw e;
    }
  }

  /**
   *
   *
   * @param {*} args
   * @param {String} args.env
   * @param {dbAlias} args.dbAlias
   * @returns
   * @memberof SqlMgr
   */
  public async baseGetSqlClient(args) {
	logger.debug(`>>> Entering baseGetSqlClient(args=${args})`);
    const func = this.baseGetSqlClient.name;
    log.api(`${func}:args:`, args);

    const connectionKey = `${args.env}_${args.dbAlias}`;

    if (connectionKey in this.currentProjectConnections) {
      return this.currentProjectConnections[connectionKey];
    }

    let connectionConfig = {};
	logger.debug(`baseGetSqlClient(args=${args}): connectionConfig → ${connectionConfig}`);
    const dbs = this.currentProjectJson.envs[args.env].db;

    for (let index = 0; index < dbs.length; index++) {
      const db = dbs[index];
      if (db.meta.dbAlias === args.dbAlias) {
        connectionConfig = dbs[index];
      }
    }

    if ('client' in connectionConfig) {
      const data = await SqlClientFactory.create(connectionConfig);
	logger.debug(`baseGetSqlClient(args=${args}): data → ${data}`);
      this.currentProjectConnections[connectionKey] = data;
      // console.log(data);
      return data;
    }

	logger.debug(`<<< Exiting baseGetSqlClient(args=${args})`);
    throw new Error(`Could not find connectionconfig ${args}`);
  }

  public async baseGetSchemaKey(args) {
	logger.debug(`>>> Entering baseGetSchemaKey(args=${args})`);
    const func = this.baseGetSqlClient.name;
    log.api(`${func}:args:`, args);

    if (!args.env) {
      throw new Error(`Environment is mandatory`);
    }

    let schemaKey = '';
	logger.debug(`baseGetSchemaKey(args=${args}): schemaKey → ${schemaKey}`);
    let connectionConfig: any = {};

    const dbs = this.currentProjectJson.envs[args.env].db;

    for (let index = 0; index < dbs.length; index++) {
      const db = dbs[index];
      if (db.meta.dbAlias === args.dbAlias) {
        connectionConfig = dbs[index];
      }
    }

    if (connectionConfig.client === 'sqlite3') {
      schemaKey = connectionConfig.connection.connection.filename;
    } else {
      schemaKey =
        connectionConfig.connection.host +
        '_' +
        connectionConfig.connection.port +
        '_' +
        connectionConfig.connection.database;
    }

	logger.debug(`<<< Exiting baseGetSchemaKey(args=${args})`);
    return schemaKey;

    throw new Error(`Could not find connectionconfig ${args}`);
  }

  public async baseCreateByWeb(args) {
	logger.debug(`>>> Entering baseCreateByWeb(args=${args})`);
    const func = this.baseCreateByWeb.name;
    const result = new Result();
    log.api(`${func}:args:`, args);

    console.log(args);

    try {
      args.folder = args.folder || args.base.folder;
      args.folder = path.dirname(args.folder);
	logger.debug(`baseCreateByWeb(args=${args}): args.folder → ${args.folder}`);
      args.title = args.title || args.base.title;
	logger.debug(`baseCreateByWeb(args=${args}): args.title → ${args.title}`);
      args.type = args.type || args.base.type;
	logger.debug(`baseCreateByWeb(args=${args}): args.type → ${args.type}`);

      if (this.isDbConnectionProject(args.baseJson)) {
        // ignore
      } else {
        await this.migrator().init(args);
        await this.migrator().sync(args);
      }

      this.baseOpenByWeb(args.baseJson);
    } catch (error) {
      log.ppe(error, func);
    }
    log.api(`${func} :result: ${result}`);
	logger.debug(`<<< Exiting baseCreateByWeb(args=${args})`);
    return result;
  }

  public async baseUpdateByWeb(args) {
	logger.debug(`>>> Entering baseUpdateByWeb(args=${args})`);
    const func = this.baseUpdateByWeb.name;

    const result = new Result();
    log.api(`${func}:args:`, args);

    console.log(args);

    try {
      await promisify(fs.unlink)(
        path.join(this.currentProjectFolder, 'config.xc.json'),
      );

      args.folder = args.folder || args.base.folder;
      args.folder = path.dirname(args.folder);
	logger.debug(`baseUpdateByWeb(args=${args}): args.folder → ${args.folder}`);
      args.title = args.title || args.base.title;
	logger.debug(`baseUpdateByWeb(args=${args}): args.title → ${args.title}`);
      args.type = args.type || args.base.type;
	logger.debug(`baseUpdateByWeb(args=${args}): args.type → ${args.type}`);

      if (this.isDbConnectionProject(args.baseJson)) {
      } else {
        await this.migrator().init(args);
        await this.migrator().sync(args);
      }

      this.baseOpenByWeb(args.baseJson);
    } catch (error) {
      log.ppe(error, func);
    }
    log.api(`${func} :result: ${result}`);
	logger.debug(`<<< Exiting baseUpdateByWeb(args=${args})`);
    return result;
  }

  public async baseUpdateWeb(args) {
	logger.debug(`>>> Entering baseUpdateWeb(args=${args})`);
    const func = this.baseUpdateWeb.name;
    const result = new Result();
    log.api(`${func}:args:`, args);

    console.log(args);

    try {
      args.title = args.title || args.base.title;
	logger.debug(`baseUpdateWeb(args=${args}): args.title → ${args.title}`);
      args.type = args.type || args.base.type;
	logger.debug(`baseUpdateWeb(args=${args}): args.type → ${args.type}`);

      if (this.isDbConnectionProject(args.baseJson)) {
      } else {
        await this.migrator().init(args);
        await this.migrator().sync(args);
      }

      this.baseOpenByWeb(args.base);
    } catch (error) {
      log.ppe(error, func);
    }
    log.api(`${func} :result: ${result}`);
	logger.debug(`<<< Exiting baseUpdateWeb(args=${args})`);
    return result;
  }

  public _getDatabaseType(str) {
	logger.debug(`>>> Entering _getDatabaseType(str=${str})`);
    switch (str) {
      case 'mysql:':
        return 'mysql';
        break;
      case 'mysql2:':
        return 'mysql2';
        break;
      case 'pg:':
        return 'pg';
        break;
      case 'sqlite3:':
        return 'sqlite3';
        break;
      case 'cockroachdb:':
        return 'pg';
        break;
      default:
		logger.debug(`<<< Exiting _getDatabaseType(str=${str})`);
        return 'mysql';
    }
  }

  public _getKnexInitObject(sqlConfig) {
	logger.debug(`>>> Entering _getKnexInitObject(sqlConfig=${sqlConfig})`);
    // console.log(sqlConfig);

    if (sqlConfig.typeOfDatabase === 'sqlite3') {
      return {
        client: 'sqlite3',
        connection: {
          // filename: "./db/sakila-sqlite"
          filename: sqlConfig.database,
        },
      };
    } else if (sqlConfig.typeOfDatabase === 'mariadb') {
      sqlConfig.typeOfDatabase = 'mysql2';
      return {
        client: sqlConfig.typeOfDatabase,
        connection: sqlConfig,
      };
    } else if (sqlConfig.typeOfDatabase === 'cockroachdb') {
      sqlConfig.typeOfDatabase = 'pg';
	logger.debug(`_getKnexInitObject(sqlConfig=${sqlConfig}): sqlConfig.typeOfDatabase → ${sqlConfig.typeOfDatabase}`);
      return {
        client: sqlConfig.typeOfDatabase,
        connection: sqlConfig,
      };
    } else {
	logger.debug(`<<< Exiting _getKnexInitObject(sqlConfig=${sqlConfig})`);
      return {
        client: sqlConfig.typeOfDatabase,
        connection: { ...sqlConfig },
      };
    }
  }

  public _getDbPort(dbType) {
	logger.debug(`>>> Entering _getDbPort(dbType=${dbType})`);
    switch (dbType) {
      case 'mysql':
      case 'mysql2':
        return 3306;
        break;
      case 'pg':
        return 5432;
        break;
      case 'sqlite3':
        return 0;
        break;
      default:
		logger.debug(`<<< Exiting _getDbPort(dbType=${dbType})`);
        return 'mysql';
    }
  }

  public _parseUrlToConnection(dbUrl) {
	logger.debug(`>>> Entering _parseUrlToConnection(dbUrl=${dbUrl})`);
    try {
      const config: any = {};

      config.connection = {};
      config.meta = {
        tn: 'nc_evolutions',
        dbAlias: 'db',
      };

      const urlParts = url.parse(dbUrl, true);
	logger.debug(`_parseUrlToConnection(dbUrl=${dbUrl}): urlParts → ${urlParts}`);

      const queryParams = urlParts.query;

      config.client = this._getDatabaseType(urlParts.protocol) || 'mysql';
      config.connection.host = urlParts.hostname || 'localhost';
      config.connection.port =
        +urlParts.port || this._getDbPort(config.typeOfDatabase);
      config.connection.user = queryParams.u || null;
      config.connection.password = queryParams.p || null;
      config.connection.database = queryParams.d || null;

      if (config.client === 'mysql') {
        config.connection.multipleStatements = true;
      }

      if (!config.connection.user || !config.connection.database) {
        let msg = config.connection.user ? '' : 'Username cant be empty';
		logger.debug(`_parseUrlToConnection(dbUrl=${dbUrl}): msg → ${msg}`);
        msg += config.connection.database ? '' : 'Database name cant be empty';
	logger.debug(`<<< Exiting _parseUrlToConnection(dbUrl=${dbUrl})`);
        throw new Error(msg);
      }

      return config;
    } catch (e) {
      console.log(e);
      throw e;
    }
  }

  public _createProjectJsonFromDbUrls(args) {
	logger.debug(`>>> Entering _createProjectJsonFromDbUrls(args=${args})`);
    try {
      const baseJson = {
        title: '',
        envs: {
          _noco: {
            db: [],
            apiClient: {
              data: [],
            },
          },
        },
        workingEnv: '_noco',
        meta: {
          version: '0.5',
          seedsFolder: 'seeds',
          queriesFolder: 'queries',
          apisFolder: 'apis',
          baseType: args.baseType || 'rest',
          type: args.type || 'mvc',
          language: args.language || 'ts',
        },
        version: '0.5',
        seedsFolder: 'seeds',
        queriesFolder: 'queries',
        apisFolder: 'apis',
        baseType: args.baseType || 'rest',
        type: args.type || 'mvc',
        language: args.language || 'ts',
        apiClient: {
          data: [],
        },
      };

      for (let i = 0; i < args.url.length; ++i) {
        const config = this._parseUrlToConnection(args.url[i]);
		logger.debug(`_createProjectJsonFromDbUrls(args=${args}): config → ${config}`);

        if (i) {
          config.meta.dbAlias = i > 1 ? `secondary${i}` : `secondary`;
        }

        baseJson.envs._noco.db.push(config);
      }

	logger.debug(`<<< Exiting _createProjectJsonFromDbUrls(args=${args})`);
      return baseJson;
    } catch (e) {
      console.log(e);
      throw e;
    }
  }

  /**
   *
   * @param {*} args
   * @param {Object} args.url - database urls
   * @memberof SqlMgr
   */
  public async baseCreateByDbUrl(args) {
	logger.debug(`>>> Entering baseCreateByDbUrl(args=${args})`);
    const func = this.baseCreateByDbUrl.name;
    const result = new Result();
	logger.debug(`baseCreateByDbUrl(args=${args}): result → ${result}`);
    log.api(`${func}:args:`, args);

    try {
      args.folder = path.join(args.folder, 'config.xc.json');

      args.base = {
        title: path.basename(path.dirname(args.folder)),
        folder: args.folder,
        type: 'mysql',
      };

	logger.debug(`baseCreateByDbUrl(args=${args}): args.base → ${args.base}`);
      args.baseJson = this._createProjectJsonFromDbUrls(args);

      // result = await this._project.create(args.base);
      if (result.code) {
        return result;
      }

      args.folder = args.folder || args.base.folder;
      args.folder = path.dirname(args.folder);
	logger.debug(`baseCreateByDbUrl(args=${args}): args.folder → ${args.folder}`);
      args.title = args.title || args.base.title;
	logger.debug(`baseCreateByDbUrl(args=${args}): args.title → ${args.title}`);
      args.type = args.type || args.base.type;
	logger.debug(`baseCreateByDbUrl(args=${args}): args.type → ${args.type}`);

      if (this.isDbConnectionProject(args.baseJson)) {
      } else {
        await this.migrator().init(args);
        await this.migrator().sync(args);
      }
      // this.baseOpen(args.base);
    } catch (error) {
      log.ppe(error, func);
    }
    log.api(`${func} :result: ${result}`);
	logger.debug(`<<< Exiting baseCreateByDbUrl(args=${args})`);
    return result;
  }

  /**
   *
   *
   * @param {*} args - base row object
   * @returns
   * @memberof SqlMgr
   */
  public async baseRemove(args) {
	logger.debug(`>>> Entering baseRemove(args=${args})`);
    const func = this.baseRemove.name;
    const result = new Result();
	logger.debug(`baseRemove(args=${args}): result → ${result}`);
    log.api(`${func}:args:`, args);

    // await this.sql-migrator().clean(args);
    await this._project.remove(args);

	logger.debug(`<<< Exiting baseRemove(args=${args})`);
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
  public async sqlOp(args, op, opArgs) {
	logger.debug(`>>> Entering sqlOp(args=${args},op=${op},opArgs=${opArgs})`);
    const func = this.sqlOp.name;
    log.api(`${func}:args:`, args, op, opArgs);

    console.log(args);

    // create sql client for this operation
    const client = await this.baseGetSqlClient(args);

    // do sql operation
    const data = await client[op](opArgs);

	logger.debug(`<<< Exiting sqlOp(args=${args},op=${op},opArgs=${opArgs})`);
    return data;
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
  public async sqlOpPlus(args, op, opArgs) {
	logger.debug(`>>> Entering sqlOpPlus(args=${args},op=${op},opArgs=${opArgs})`);
    const func = this.sqlOpPlus.name;
    log.api(`${func}:args:`, args, op, opArgs);

    console.log(args);

    // create sql client for this operation
    const sqlClient = await this.baseGetSqlClient(args);

    // do sql operation
    const sqlMigrationStatements = await sqlClient[op](opArgs);
    console.log(
      `Sql Migration Statement for '${op}'`,
      sqlMigrationStatements.data.object,
    );

    args.folder = this.currentProjectFolder;
	logger.debug(`sqlOpPlus(args=${args},op=${op},opArgs=${opArgs}): args.folder → ${args.folder}`);

    if (this.isProjectDbConnection()) {
    } else {
      // create sql migration files
      const sqlMigrationFiles = await this.migrator().migrationsCreate(args);
      console.log(`Sql Migration Files for '${op}'`, sqlMigrationFiles);

      // write sql statements to migration files
      console.log(
        `Write sql migration files for '${op}' with`,
        sqlMigrationStatements,
      );
      await this.migrator().migrationsWrite({
        ...args,
        ...sqlMigrationStatements.data.object,
        folder: this.currentProjectFolder,
        up: sqlMigrationFiles.up,
        down: sqlMigrationFiles.down,
      });

      // mark as migration done in nc_evolutions table
      console.log(
        `TODO: write sql migration files for '${op}' with`,
        sqlMigrationStatements,
      );
      const migrationArgs = {
        ...args,
        sqlContentMigrate: 0,
        migrationSteps: 9999,
        folder: this.currentProjectFolder,
        sqlClient,
      };
      // console.log(`Migration up args for '${op}'`, migrationArgs);
      await this.migrator().migrationsUp(migrationArgs);
    }

	logger.debug(`<<< Exiting sqlOpPlus(args=${args},op=${op},opArgs=${opArgs})`);
    return sqlMigrationStatements;
  }

  public createExpressRoutes(tables, relations, router = 'express') {
	logger.debug(`>>> Entering createExpressRoutes(tables=${tables},relations=${relations},router=${router})`);
    const routes = [];

    const id = router === 'express' ? ':id' : '{id}';
	logger.debug(`createExpressRoutes(tables=${tables},relations=${relations},router=${router}): id → ${id}`);
    const parentId = router === 'express' ? ':parentId' : '{parentId}';
	logger.debug(`createExpressRoutes(tables=${tables},relations=${relations},router=${router}): parentId → ${parentId}`);

    for (let i = 0; i < tables.length; ++i) {
      /**************** START : express routes ****************/
      routes.push({
        type: 'get',
        url: `/api/v1/${tables[i].tn}`,
        routeFunction: 'list',
        tn: tables[i].tn,
        enabled: true,
      });

      routes.push({
        type: 'post',
        url: `/api/v1/${tables[i].tn}`,
        routeFunction: 'create',
        tn: tables[i].tn,
        enabled: true,
      });

      routes.push({
        type: 'get',
        url: `/api/v1/${tables[i].tn}/${id}`,
        routeFunction: 'read',
        tn: tables[i].tn,
        enabled: true,
      });

      routes.push({
        type: 'put',
        url: `/api/v1/${tables[i].tn}/${id}`,
        routeFunction: 'update',
        tn: tables[i].tn,
        enabled: true,
      });

      routes.push({
        type: 'delete',
        url: `/api/v1/${tables[i].tn}/${id}`,
        routeFunction: 'delete',
        tn: tables[i].tn,
        enabled: true,
      });

      const hasManyRelations = relations.filter((r) => r.tn === tables[i].tn);
	logger.debug(`createExpressRoutes(tables=${tables},relations=${relations},router=${router}): hasManyRelations → ${hasManyRelations}`);

      for (let j = 0; j < hasManyRelations.length; ++j) {
        routes.push({
          type: 'get',
          url: `/api/v1/${hasManyRelations[j].rtn}/${parentId}/${tables[i].tn}`,
          routeFunction: `${hasManyRelations[j].rtn}_has_many_${tables[i].tn}`,
          tn: tables[i].tn,
          relation: hasManyRelations[j].rtn,
          enabled: true,
        });
      }

      /**************** END : express routes ****************/
    }

	logger.debug(`<<< Exiting createExpressRoutes(tables=${tables},relations=${relations},router=${router})`);
    return routes;
  }

  public getDbType({ env, dbAlias }) {
	logger.debug(`>>> Entering getDbType(env=${env},dbAlias=${dbAlias})`);
    const db = this.currentProjectJson.envs[env].db.find(
      (db) => db.meta.dbAlias === dbAlias,
    );
	logger.debug(`<<< Exiting getDbType(env=${env},dbAlias=${dbAlias})`);
    return db.client;
  }

  public async copyAuthMigrations(args) {
	logger.debug(`>>> Entering copyAuthMigrations(args=${args})`);
    try {
      const dbs = this.currentProjectJson.envs._noco.db;
      const dbType = dbs[0].client;

      console.time('Copy and delete auth user migrations');

      const sqlClient = await this.baseGetSqlClient({
        env: '_noco',
        dbAlias: 'db',
      });
      const usersTableExists = await sqlClient.hasTable({ tn: 'xc_users' });
	logger.debug(`copyAuthMigrations(args=${args}): usersTableExists → ${usersTableExists}`);

      if (usersTableExists && usersTableExists.data.value) {
        console.log('A users table already exists, skip auth migrations');
        return;
      }

      if (!args.noauth) {
        await fsExtra.copy(
          path.join(
            this.currentProjectFolder,
            'server',
            'tool',
            'misc',
            'auth',
            dbType,
          ),
          path.join(
            this.currentProjectFolder,
            'server',
            'tool',
            'db',
            'migrations',
          ),
        );
        await fsExtra.remove(
          path.join(this.currentProjectFolder, 'server', 'tool', 'misc'),
        );
      }
      console.timeEnd('Copy and delete auth user migrations');
    } catch (e) {
      console.log('auth migration copying', e);
    }
	logger.debug(`<<< Exiting copyAuthMigrations(args=${args})`);
  }

  public isProjectRest() {
	logger.debug('>>> Entering isProjectRest()');
	logger.debug('<<< Exiting isProjectRest()');
    return this.currentProjectJson.baseType.toLowerCase() === 'rest';
  }

  public isProjectGrpc() {
	logger.debug('>>> Entering isProjectGrpc()');
	logger.debug('<<< Exiting isProjectGrpc()');
    return this.currentProjectJson.baseType.toLowerCase() === 'grpc';
  }

  public isProjectGraphql() {
	logger.debug('>>> Entering isProjectGraphql()');
	logger.debug('<<< Exiting isProjectGraphql()');
    return this.currentProjectJson.baseType.toLowerCase() === 'graphql';
  }

  public isProjectMigrations() {
	logger.debug('>>> Entering isProjectMigrations()');
	logger.debug('<<< Exiting isProjectMigrations()');
    return this.currentProjectJson.baseType.toLowerCase() === 'migrations';
  }

  public isProjectDbConnection() {
	logger.debug('>>> Entering isProjectDbConnection()');
	logger.debug('<<< Exiting isProjectDbConnection()');
    return this.currentProjectJson.baseType.toLowerCase() === 'dbconnection';
  }

  public isProjectNoApis() {
	logger.debug('>>> Entering isProjectNoApis()');
	logger.debug('<<< Exiting isProjectNoApis()');
    return (
      this.currentProjectJson.baseType.toLowerCase() === 'dbconnection' ||
      this.currentProjectJson.baseType.toLowerCase() === 'migrations'
    );
  }

  public isRestProject(baseJson) {
	logger.debug(`>>> Entering isRestProject(baseJson=${baseJson})`);
	logger.debug(`<<< Exiting isRestProject(baseJson=${baseJson})`);
    return baseJson.baseType.toLowerCase() === 'rest';
  }

  public isMvc() {
	logger.debug('>>> Entering isMvc()');
	logger.debug('<<< Exiting isMvc()');
    return (
      this.currentProjectJson.type &&
      this.currentProjectJson.type.toLowerCase() === 'mvc'
    );
  }

  public isGraphqlProject(baseJson) {
	logger.debug(`>>> Entering isGraphqlProject(baseJson=${baseJson})`);
	logger.debug(`<<< Exiting isGraphqlProject(baseJson=${baseJson})`);
    return baseJson.baseType.toLowerCase() === 'graphql';
  }

  public isMigrationsProject(baseJson) {
	logger.debug(`>>> Entering isMigrationsProject(baseJson=${baseJson})`);
	logger.debug(`<<< Exiting isMigrationsProject(baseJson=${baseJson})`);
    return baseJson.baseType.toLowerCase() === 'migrations';
  }

  public isDbConnectionProject(baseJson?) {
	logger.debug(`>>> Entering isDbConnectionProject(baseJson=${baseJson})`);
	logger.debug(`<<< Exiting isDbConnectionProject(baseJson=${baseJson})`);
    return baseJson?.baseType?.toLowerCase() === 'dbConnection';
  }

  public isNoApisProject(baseJson) {
	logger.debug(`>>> Entering isNoApisProject(baseJson=${baseJson})`);
	logger.debug(`<<< Exiting isNoApisProject(baseJson=${baseJson})`);
    return (
      baseJson.baseType.toLowerCase() === 'dbConnection' ||
      baseJson.baseType.toLowerCase() === 'migrations'
    );
  }

  public async handleApiCall(apiMeta) {
	logger.debug(`>>> Entering handleApiCall(apiMeta=${apiMeta})`);
    const req = this.axiosRequestMake(apiMeta);
    // t = process.hrtime();
    const data = await require('axios')(req);
	logger.debug(`handleApiCall(apiMeta=${apiMeta}): req → ${req}`);
	logger.debug(`handleApiCall(apiMeta=${apiMeta}): data → ${data}`);

    apiMeta.response.status = data.status;
    apiMeta.response.headers = data.headers;
    apiMeta.response.data = data.data;

	logger.debug(`<<< Exiting handleApiCall(apiMeta=${apiMeta})`);
    return {
      ...apiMeta,
      body: JSON.stringify(apiMeta.body, null, 2),
      response: {
        ...apiMeta.response,
        // timeTaken: t2,
        createdAt: Date.now(),
      },
    };
  }

  public async handleAxiosCall(apiMeta) {
	logger.debug(`>>> Entering handleAxiosCall(apiMeta=${apiMeta})`);
    // t = process.hrtime();
    const data = await require('axios')(...apiMeta);
	logger.debug(`handleAxiosCall(apiMeta=${apiMeta}): data → ${data}`);

    T.emit('evt', { evt_type: 'import:excel:url' });
	logger.debug(`<<< Exiting handleAxiosCall(apiMeta=${apiMeta})`);
    return data.data;
  }

  public axiosRequestMake(apiMeta) {
	logger.debug(`>>> Entering axiosRequestMake(apiMeta=${apiMeta})`);
    if (apiMeta.body) {
      try {
        apiMeta.body = JSON.parse(apiMeta.body);
      } catch (e) {
        console.log(e);
      }
    }

    if (apiMeta.auth) {
      try {
        apiMeta.auth = JSON.parse(apiMeta.auth);
      } catch (e) {
        console.log(e);
      }
    }

    apiMeta.response = {};
	logger.debug(`axiosRequestMake(apiMeta=${apiMeta}): apiMeta.response → ${apiMeta.response}`);
    const req = {
      params: apiMeta.parameters
        ? apiMeta.parameters.reduce((paramsObj, param) => {
            if (param.name && param.enabled) {
              paramsObj[param.name] = param.value;
            }
            return paramsObj;
          }, {})
        : {},
      url: apiMeta.path,
      method: apiMeta.method,
      data: apiMeta.body,
      headers: apiMeta.headers
        ? apiMeta.headers.reduce((headersObj, header) => {
            if (header.name && header.enabled) {
              headersObj[header.name] = header.value;
            }
            return headersObj;
          }, {})
        : {},
      withCredentials: true,
    };
	logger.debug(`<<< Exiting axiosRequestMake(apiMeta=${apiMeta})`);
    return req;
  }

  public async migrationsList(args) {
	logger.debug(`>>> Entering migrationsList(args=${args})`);
	logger.debug(`<<< Exiting migrationsList(args=${args})`);
    return this._migrator.migrationsList(args);
  }

  public async migrationsUp(args) {
	logger.debug(`>>> Entering migrationsUp(args=${args})`);
	logger.debug(`<<< Exiting migrationsUp(args=${args})`);
    return this._migrator.migrationsUp(args);
  }

  public async migrationsDown(args) {
	logger.debug(`>>> Entering migrationsDown(args=${args})`);
	logger.debug(`<<< Exiting migrationsDown(args=${args})`);
    return this._migrator.migrationsDown(args);
  }

  public async migrationsToSql(args) {
	logger.debug(`>>> Entering migrationsToSql(args=${args})`);
	logger.debug(`<<< Exiting migrationsToSql(args=${args})`);
    return this._migrator.migrationsToSql(args);
  }

  public async executeRawQuery(args, query) {
	logger.debug(`>>> Entering executeRawQuery(args=${args},query=${query})`);
    const client = await this.baseGetSqlClient(args);
	logger.debug(`executeRawQuery(args=${args},query=${query}): client → ${client}`);
    return client.raw(query);
  }

  public async baseChangeEnv(args) {
	logger.debug(`>>> Entering baseChangeEnv(args=${args})`);
    try {
      const xcConfig = JSON.parse(
        await promisify(fs.readFile)(
          path.join(this.currentProjectFolder, 'config.xc.json'),
          'utf8',
        ),
      );
      xcConfig.workingEnv = args.env;
      await promisify(fs.writeFile)(
        path.join(this.currentProjectFolder, 'config.xc.json'),
        JSON.stringify(xcConfig, null, 2),
      );
    } catch (e) {
	logger.debug(`baseChangeEnv(args=${args}): xcConfig.workingEnv → ${xcConfig.workingEnv}`);
      console.log(e);
	logger.debug(`<<< Exiting baseChangeEnv(args=${args})`);
      throw e;
    }
  }

  // table alias functions

  public async getTableNameAlias({ inflectionFn, tn }) {
	logger.debug(`>>> Entering getTableNameAlias(inflectionFn=${inflectionFn},tn=${tn})`);
    if (inflectionFn) {
	logger.debug(`<<< Exiting getTableNameAlias(inflectionFn=${inflectionFn},tn=${tn})`);
      return inflection[inflectionFn](tn);
    }
    return tn;
  }

  public async getColumnNameAlias({ inflectionFn, cn }) {
	logger.debug(`>>> Entering getColumnNameAlias(inflectionFn=${inflectionFn},cn=${cn})`);
    if (inflectionFn) {
	logger.debug(`<<< Exiting getColumnNameAlias(inflectionFn=${inflectionFn},cn=${cn})`);
      return inflection[inflectionFn](cn);
    }
    return cn;
  }

  public async handleRequest(operation, args) {
	logger.debug(`>>> Entering handleRequest(operation=${operation},args=${args})`);
    let result;

    try {
      const op = (
        args.sqlOpPlus &&
        !process.env.NC_TRY &&
        !('NC_MIGRATIONS_DISABLED' in process.env)
          ? this.sqlOpPlus
          : this.sqlOp
      ).bind(this);

      switch (operation) {
        case 'tableCreateStatement':
          console.log('Within tableCreateStatement handler', args);
          result = await op(args, 'tableCreateStatement', args.args);
          break;
        case 'tableInsertStatement':
          console.log('Within tableInsertStatement handler', args);
          result = await op(args, 'tableInsertStatement', args.args);
          break;
        case 'tableUpdateStatement':
          console.log('Within tableUpdateStatement handler', args);
          result = await op(args, 'tableUpdateStatement', args.args);
          break;
        case 'tableSelectStatement':
          console.log('Within tableSelectStatement handler', args);
          result = await op(args, 'tableSelectStatement', args.args);
          break;
        case 'tableDeleteStatement':
          console.log('Within tableDeleteStatement handler', args);
          result = await op(args, 'tableDeleteStatement', args.args);
          break;
        case ToolOps.DB_TABLE_LIST:
          console.log('Within DB_TABLE_LIST handler', args);
          result = await op(args, 'tableList', args.args);
          break;
        case ToolOps.DB_VIEW_LIST:
          console.log('Within DB_VIEW_LIST handler', args);
          result = await op(args, 'viewList', args.args);
          break;
        case ToolOps.DB_FUNCTION_LIST:
          console.log('Within DB_FUNCTION_LIST handler', args);
          result = await op(args, 'functionList', args.args);
          break;
        case ToolOps.DB_SEQUENCE_LIST:
          console.log('Within DB_SEQUENCE_LIST handler', args);
          result = await op(args, 'sequenceList', args.args);
          break;
        case ToolOps.DB_PROCEDURE_LIST:
          console.log('Within DB_PROCEDURE_LIST handler', args);
          result = await op(args, 'procedureList', args.args);
          break;
        case ToolOps.DB_TABLE_COLUMN_LIST:
          console.log('Within DB_TABLE_COLUMN_LIST handler', args);
          result = await op(args, 'columnList', args.args);
          break;
        case ToolOps.DB_TABLE_TRIGGER_LIST:
          console.log('Within DB_TABLE_TRIGGER_LIST handler', args);
          result = await op(args, 'triggerList', args.args);
          break;
        case ToolOps.DB_TABLE_RELATION_LIST:
          console.log('Within DB_TABLE_RELATION_LIST handler', args);
          result = await op(args, 'relationList', args.args);
          break;
        case ToolOps.DB_TABLE_RELATION_LIST_ALL:
          console.log('Within DB_TABLE_RELATION_LIST_ALL handler', args);
          result = await op(args, 'relationListAll', args.args);
          break;
        case ToolOps.DB_TABLE_INDEX_LIST:
          console.log('Within DB_TABLE_INDEX_LIST handler', args);
          result = await op(args, 'indexList', args.args);
          break;
        case ToolOps.DB_TABLE_ROW_LIST:
          console.log('Within DB_TABLE_ROW_LIST handler', args);
          result = await op(args, 'list', args.args);
          break;

        case ToolOps.DB_TABLE_RENAME:
          console.log('Within DB_TABLE_RENAME handler', args);
          result = await op(args, 'tableRename', args.args);
          break;

        case ToolOps.DB_TABLE_CREATE:
          console.log('Within DB_TABLE_CREATE handler', args);
          result = await op(args, 'tableCreate', args.args);
          break;
        case ToolOps.DB_VIEW_CREATE:
          console.log('Within DB_VIEW_CREATE handler', args);
          result = await op(args, 'viewCreate', args.args);
          break;
        case ToolOps.DB_FUNCTION_CREATE:
          console.log('Within DB_FUNCTION_CREATE handler', args);
          result = await op(args, 'functionCreate', args.args);
          break;
        case ToolOps.DB_SEQUENCE_CREATE:
          console.log('Within DB_SEQUENCE_CREATE handler', args);
          result = await op(args, 'sequenceCreate', args.args);
          break;
        case ToolOps.DB_PROCEDURE_CREATE:
          console.log('Within DB_PROCEDURE_CREATE handler', args);
          result = await op(args, 'procedureCreate', args.args);
          break;

        case ToolOps.DB_TABLE_TRIGGER_CREATE:
          console.log('Within DB_TABLE_TRIGGER_CREATE handler', args);
          result = await op(args, 'triggerCreate', args.args);
          break;
        case ToolOps.DB_TABLE_RELATION_CREATE:
          console.log('Within DB_TABLE_RELATION_CREATE handler', args);
          args.args.foreignKeyName =
            args.args.foreignKeyName || `fk${randomID()}`;
          result = await op(args, 'relationCreate', args.args);
          break;
        case ToolOps.DB_TABLE_INDEX_CREATE:
          console.log('Within DB_TABLE_INDEX_CREATE handler', args);
          result = await op(args, 'indexCreate', args.args);
          break;
        case ToolOps.DB_TABLE_ROW_CREATE:
          console.log('Within DB_TABLE_ROW_CREATE handler', args);
          result = await op(args, 'insert', args.args);
          break;
        case ToolOps.DB_TABLE_UPDATE:
          console.log('Within DB_TABLE_UPDATE handler', args);
          result = await op(args, 'tableUpdate', args.args);
          break;
        case ToolOps.DB_VIEW_UPDATE:
          console.log('Within DB_VIEW_UPDATE handler', args);
          result = await op(args, 'viewUpdate', args.args);
          break;
        case ToolOps.DB_FUNCTION_UPDATE:
          console.log('Within DB_FUNCTION_UPDATE handler', args);
          result = await op(args, 'functionUpdate', args.args);
          break;
        case ToolOps.DB_SEQUENCE_UPDATE:
          console.log('Within DB_SEQUENCE_UPDATE handler', args);
          result = await op(args, 'sequenceUpdate', args.args);
          break;
        case ToolOps.DB_PROCEDURE_UPDATE:
          console.log('Within DB_PROCEDURE_UPDATE handler', args);
          result = await op(args, 'procedureUpdate', args.args);
          break;

        case ToolOps.DB_TABLE_TRIGGER_UPDATE:
          console.log('Within DB_TABLE_TRIGGER_UPDATE handler', args);
          result = await op(args, 'triggerUpdate', args.args);
          break;
        case ToolOps.DB_TABLE_RELATION_UPDATE:
          console.log('Within DB_TABLE_RELATION_UPDATE handler', args);
          result = await op(args, 'relationUpdate', args.args);
          break;
        case ToolOps.DB_TABLE_INDEX_UPDATE:
          console.log('Within DB_TABLE_INDEX_UPDATE handler', args);
          result = await op(args, 'indexUpdate', args.args);
          break;
        case ToolOps.DB_TABLE_ROW_UPDATE:
          console.log('Within DB_TABLE_ROW_UPDATE handler', args);
          result = await op(args, 'update', args.args);
          break;
        case ToolOps.DB_TABLE_DELETE:
          console.log('Within DB_TABLE_DELETE handler', args);
          result = await op(args, 'tableDelete', args.args);
          break;
        case ToolOps.DB_VIEW_DELETE:
          console.log('Within DB_VIEW_DELETE handler', args);
          result = await op(args, 'viewDelete', args.args);
          break;
        case ToolOps.DB_FUNCTION_DELETE:
          console.log('Within DB_FUNCTION_DELETE handler', args);
          result = await op(args, 'functionDelete', args.args);
          break;
        case ToolOps.DB_SEQUENCE_DELETE:
          console.log('Within DB_SEQUENCE_DELETE handler', args);
          result = await op(args, 'sequenceDelete', args.args);
          break;
        case ToolOps.DB_PROCEDURE_DELETE:
          console.log('Within DB_PROCEDURE_DELETE handler', args);
          result = await op(args, 'procedureDelete', args.args);
          break;

        case ToolOps.DB_TABLE_TRIGGER_DELETE:
          console.log('Within DB_TABLE_TRIGGER_DELETE handler', args);
          result = await op(args, 'triggerDelete', args.args);
          break;
        case ToolOps.DB_TABLE_RELATION_DELETE:
          console.log('Within DB_TABLE_RELATION_DELETE handler', args);
          result = await op(args, 'relationDelete', args.args);
          break;
        case ToolOps.DB_TABLE_INDEX_DELETE:
          console.log('Within DB_TABLE_INDEX_DELETE handler', args);
          result = await op(args, 'indexDelete', args.args);
          break;
        case ToolOps.DB_TABLE_ROW_DELETE:
          console.log('Within DB_TABLE_ROW_DELETE handler', args);
          result = await op(args, 'delete', args.args);
          break;
        case ToolOps.DB_GET_KNEX_DATA_TYPES:
          console.log('Within DB_TABLE_ROW_DELETE handler', args);
          result = await op(args, 'getKnexDataTypes', args.args);
          break;
        case ToolOps.DB_PROJECT_OPEN_BY_WEB:
          console.log('Within DB_PROJECT_OPEN handler', args);
          result = '';
          break;
        case ToolOps.PROJECT_READ_BY_WEB:
          console.log('Within PROJECT_READ_BY_WEB handler', args);
          result = this.baseReadByWeb({});
          break;
        case ToolOps.DB_VIEW_READ:
          console.log('Within DB_VIEW_READ handler', args);
          result = await op(args, 'viewRead', args.args);
          break;
        case ToolOps.DB_FUNCTION_READ:
          console.log('Within DB_FUNCTION_READ handler', args);
          result = await op(args, 'functionRead', args.args);
          break;
        case ToolOps.DB_PROCEDURE_READ:
          console.log('Within DB_FUNCTION_READ handler', args);
          result = await op(args, 'procedureRead', args.args);
          break;

        case ToolOps.IMPORT_FRESH:
          console.log('Within IMPORT_FRESH handler', args);
          result = await importFresh(args.args.path);
          break;
        case ToolOps.WRITE_FILE:
          console.log('Within WRITE_FILE handler', args);
          result = await promisify(fs.writeFile)(
            args.args.path,
            args.args.data,
          );
          break;

        case ToolOps.REST_API_CALL:
          console.log('Within REST_API_CALL handler', args);
          result = this.handleApiCall(args.args);
          break;
        case 'handleAxiosCall':
          console.log('Within handleAxiosCall handler', args);
          result = this.handleAxiosCall(args.args);
          break;

        case ToolOps.PROJECT_MIGRATIONS_LIST:
          console.log('Within PROJECT_MIGRATIONS_LIST handler', args);
          result = await this.migrationsList(args.args);
          break;
        case ToolOps.PROJECT_MIGRATIONS_UP:
          console.log('Within PROJECT_MIGRATIONS_UP handler', args);
          result = await this.migrationsUp(args.args);
          break;
        case ToolOps.PROJECT_MIGRATIONS_DOWN:
          console.log('Within PROJECT_MIGRATIONS_DOWN handler', args);
          result = await this.migrationsDown(args.args);
          break;
        case ToolOps.PROJECT_MIGRATIONS_TO_SQL:
          console.log('Within PROJECT_MIGRATIONS_TO_SQL handler', args);
          result = await this.migrationsToSql(args.args);
          break;

        case ToolOps.SQL_CLIENT_EXECUTE_RAW_QUERY:
          console.log('Within SQL_CLIENT_EXECUTE_RAW_QUERY handler', args);
          result = await this.executeRawQuery(args, args.args);
          break;

        case ToolOps.PROJECT_HAS_DB:
          console.log('Within PROJECT_HAS_DB handler', args);
          result = await this.baseHasDb();
          break;

        case ToolOps.TEST_CONNECTION:
          console.log('Within TEST_CONNECTION handler', args);
          result = await this.testConnection(args.args);
          break;

        case ToolOps.PROJECT_CREATE_BY_WEB:
          console.log('Within PROJECT_CREATE_BY_WEB handler', args);
          result = await this.baseCreateByWeb(args.args);
          break;

        case ToolOps.PROJECT_UPDATE_BY_WEB:
          console.log('Within PROJECT_UPDATE_BY_WEB handler', args);
          result = await this.baseUpdateByWeb(args.args);
          break;

        case ToolOps.PROJECT_CHANGE_ENV:
          console.log('Within PROJECT_CHANGE_ENV handler', args);
          result = await this.baseChangeEnv(args.args);
          break;

        case 'tableMetaCreate':
        case 'tableMetaDelete':
        case 'tableMetaRecreate':
        case 'viewMetaCreate':
        case 'viewMetaDelete':
        case 'viewMetaRecreate':
        case 'procedureMetaCreate':
        case 'procedureMetaDelete':
        case 'procedureMetaRecreate':
        case 'functionMetaCreate':
        case 'functionMetaDelete':
        case 'functionMetaRecreate':
          result = { msg: 'success' };
          break;

        default:
          throw new Error('Operation not found');
          break;
      }
    } catch (e) {
	logger.error(`Exception in handleRequest(operation=${operation},args=${args}): ${(e as Error).message}`, e);
      throw e;
    } finally {
    }
	logger.debug(`<<< Exiting handleRequest(operation=${operation},args=${args})`);
    return result;
  }

  public async handleRequestWithFile(operation, _args, _file) {
	logger.debug(`>>> Entering handleRequestWithFile(operation=${operation},_args=${_args},_file=${_file})`);
    let result;

    try {
      // console.log(operation, args);

      // const op = (args.sqlOpPlus ? this.sqlOpPlus : this.sqlOp).bind(this);

      switch (operation) {
        default:
          throw new Error('Operation not found');
          break;
      }
    } catch (e) {
	logger.error(`Exception in handleRequestWithFile(operation=${operation},_args=${_args},_file=${_file}): ${(e as Error).message}`, e);
      throw e;
    } finally {
    }
	logger.debug(`<<< Exiting handleRequestWithFile(operation=${operation},_args=${_args},_file=${_file})`);
    return result;
  }

  public baseHasDb() {
	logger.debug('>>> Entering baseHasDb()');
    for (const env of Object.values(this.currentProjectJson.envs) as any[]) {
      if (env.db.length) {
        return true;
      }
    }
	logger.debug('<<< Exiting baseHasDb()');
    return false;
  }

  public static stats: any;
}

SqlMgr.stats = SqlMgr.stats || {};
