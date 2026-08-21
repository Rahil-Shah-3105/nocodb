import mapKeys from 'lodash/mapKeys';
import Debug from '../../../util/Debug';
import Result from '../../../util/Result';
import MysqlClient from './MysqlClient';
const logger = new Logger('CacheMgr');

const log = new Debug('VitessClient');

class Vitess extends MysqlClient {
  constructor(connectionConfig: any) {
    super(connectionConfig);
	logger.debug(`>>> Entering constructor(connectionConfig=${connectionConfig})`);
	logger.debug(`<<< Exiting constructor(connectionConfig=${connectionConfig})`);
  }

  async relationList(_args: any = {}) {
	logger.debug(`>>> Entering relationList(_args=${_args})`);
    const result = new Result();
    result.data.list = [];
	logger.debug(`relationList(_args=${_args}): result → ${result}`);
	logger.debug(`<<< Exiting relationList(_args=${_args})`);
    return result;
  }

  async relationListAll(_args: any = {}) {
	logger.debug(`>>> Entering relationListAll(_args=${_args})`);
    const result = new Result();
    result.data.list = [];
	logger.debug(`relationListAll(_args=${_args}): result → ${result}`);
	logger.debug(`<<< Exiting relationListAll(_args=${_args})`);
    return result;
  }

  /**
   *
   * @param {Object} - args - for future reasons
   * @returns {Object[]} - databases
   * @property {String} - databases[].database_name
   */
  async databaseList(args: any = {}) {
	logger.debug(`>>> Entering databaseList(args=${args})`);
    const func = this.databaseList.name;
    const result = new Result();
	logger.debug(`databaseList(args=${args}): result → ${result}`);
    log.api(`${func}:args:`, args);

    try {
      const response = await this.sqlClient.raw('SHOW databases');
	logger.debug(`databaseList(args=${args}): response → ${response}`);

      log.debug(response.length);

      if (response.length === 2) {
        for (let i = 0; i < response[0].length; ++i) {
          response[0][i].database_name = response[0][i].Databases;
        }
        result.data.list = response[0];
      } else {
        log.debug(
          'Unknown response for databaseList:',
          result.data.list.length,
        );
        result.data.list = [];
      }
    } catch (e) {
      log.ppe(e, func);
      throw e;
    }

    log.api(`${func}: result`, result.data.list.length);

	logger.debug(`<<< Exiting databaseList(args=${args})`);
    return result;
  }

  /**
   *
   * @param {Object} - args - for future reasons
   * @returns {Object[]} - tables
   * @property {String} - tables[].tn
   */
  async tableList(args: any = {}) {
	logger.debug(`>>> Entering tableList(args=${args})`);
    const func = this.tableList.name;
    const result = new Result();
	logger.debug(`tableList(args=${args}): result → ${result}`);
    log.api(`${func}:args:`, args);

    try {
      const response = await this.sqlClient.raw('SHOW TABLES');
	logger.debug(`tableList(args=${args}): response → ${response}`);
      const keyInResponse = `Tables_in_vt_${this.connectionConfig.connection.database}`;

      if (response.length === 2) {
        for (let i = 0; i < response[0].length; ++i) {
          response[0][i].tn = response[0][i][keyInResponse];
        }
        result.data.list = response[0];
      } else {
        log.debug(
          'Unknown response for databaseList:',
          result.data.list.length,
        );
        result.data.list = [];
      }
    } catch (e) {
      log.ppe(e, func);
      throw e;
    }

    log.api(`${func}: result`, result.data.list.length);

	logger.debug(`<<< Exiting tableList(args=${args})`);
    return result;
  }

  /**
   *
   * @param {Object} - args - Input arguments
   * @param {Object} - args.tn -
   * @returns {Object[]} - columns
   * @property {String} - columns[].tn
   * @property {String} - columns[].cn
   * @property {String} - columns[].dt
   * @property {String} - columns[].dtx
   * @property {String} - columns[].np
   * @property {String} - columns[].ns -
   * @property {String} - columns[].clen -
   * @property {String} - columns[].dp -
   * @property {String} - columns[].cop -
   * @property {String} - columns[].pk -
   * @property {String} - columns[].nrqd -
   * @property {String} - columns[].not_nullable -
   * @property {String} - columns[].ct -
   * @property {String} - columns[].un -
   * @property {String} - columns[].ai -
   * @property {String} - columns[].unique -
   * @property {String} - columns[].cdf -
   * @property {String} - columns[].cc -
   * @property {String} - columns[].csn -
   */
  async columnList(args: any = {}) {
	logger.debug(`>>> Entering columnList(args=${args})`);
    const func = this.columnList.name;
    const result = new Result();
	logger.debug(`columnList(args=${args}): result → ${result}`);
    log.api(`${func}:args:`, args);

    try {
      args.databaseName = this.connectionConfig.connection.database;

      const response = await this.sqlClient.raw(
        `select *, table_name as tn from information_schema.columns where table_name = ? ORDER by ordinal_position`,
        [args.tn],
      );

	logger.debug(`columnList(args=${args}): response → ${response}`);
	logger.debug(`columnList(args=${args}): args.databaseName → ${args.databaseName}`);
      if (response.length === 2) {
        const columns = [];

        for (let i = 0; i < response[0].length; ++i) {
          const column: any = {};

          response[0][i] = mapKeys(response[0][i], (_v, k) => k.toLowerCase());

          column.tn = args.tn;
		logger.debug(`columnList(args=${args}): column.tn → ${column.tn}`);
		logger.debug(`columnList(args=${args}): column.dt → ${column.dt}`);
		logger.debug(`columnList(args=${args}): column.np → ${column.np}`);
		logger.debug(`columnList(args=${args}): column.ns → ${column.ns}`);
		logger.debug(`columnList(args=${args}): column.clen → ${column.clen}`);
          column.cn = response[0][i].cn;
		logger.debug(`columnList(args=${args}): column.cn → ${column.cn}`);
          column.dt = response[0][i].dt;
          column.np = response[0][i].np;
          column.ns = response[0][i].ns;
          column.clen = response[0][i].clen;
          // column.dp = response[0][i].dp;
          column.cop = response[0][i].op;
		logger.debug(`columnList(args=${args}): column.cop → ${column.cop}`);
          column.dtx = this.getKnexDataType(column.dt);
          column.pk = response[0][i].ck === 'PRI';

          column.nrqd = response[0][i].nrqd !== 'NO';
          column.not_nullable = !column.nrqd;
		logger.debug(`columnList(args=${args}): column.not_nullable → ${column.not_nullable}`);

          response[0][i].ct = response[0][i].ct || '';
          column.un = response[0][i].ct.indexOf('unsigned') !== -1;

          column.ct = response[0][i].ct || '';
		logger.debug(`columnList(args=${args}): column.ct → ${column.ct}`);
          response[0][i].ext = response[0][i].ext || '';
          column.ai = response[0][i].ext.indexOf('auto_increment') !== -1;

          response[0][i].cst = response[0][i].cst || ' ';
          column.unique = response[0][i].cst.indexOf('UNIQUE') !== -1;

          column.cdf = response[0][i].cdf;
		logger.debug(`columnList(args=${args}): column.cdf → ${column.cdf}`);
          column.cc = response[0][i].cc;
		logger.debug(`columnList(args=${args}): column.cc → ${column.cc}`);

          column.csn = response[0][i].csn;
		logger.debug(`columnList(args=${args}): column.csn → ${column.csn}`);

          columns.push(column);

          // column['dtx'] = response[0][i]['dt'];
        }

        result.data.list = columns;
      } else {
        log.debug('Unknown response for databaseList:', response);
        result.data.list = [];
      }
    } catch (e) {
      log.ppe(e, func);
      throw e;
    }

    log.api(`${func}: result list length = `, result.data.list.length);

	logger.debug(`<<< Exiting columnList(args=${args})`);
    return result;
  }

  /**
   *
   * @param {Object} - args - Input arguments
   * @param {Object} - args.tn -
   * @returns {Object[]} - indexes
   * @property {String} - indexes[].cstn -
   * @property {String} - indexes[].cn -
   * @property {String} - indexes[].op -
   * @property {String} - indexes[].puc -
   * @property {String} - indexes[].cst -
   */
  async constraintList(args: any = {}) {
	logger.debug(`>>> Entering constraintList(args=${args})`);
    const func = this.constraintList.name;
    const result = new Result();
	logger.debug(`constraintList(args=${args}): result → ${result}`);
    log.api(`${func}:args:`, args);

    try {
      const response = await this.sqlClient.raw(
        `select *, TABLE_NAME as tn from INFORMATION_SCHEMA.KEY_COLUMN_USAGE where TABLE_NAME = ? ORDER by ordinal_position;`,
        [args.tn],
      );

	logger.debug(`constraintList(args=${args}): response → ${response}`);
      if (response.length === 2) {
        const indexes = [];

        for (let i = 0; i < response[0].length; ++i) {
          let index = response[0][i];
          index = mapKeys(index, function (_v, k) {
			logger.debug(`>>> Entering mapKeys(index=${index})`);
            return k.toLowerCase();
          });
          indexes.push(index);
        }

        result.data.list = indexes;
      } else {
        log.debug(
          'Unknown response for databaseList:',
          result.data.list.length,
        );
        result.data.list = [];
      }
    } catch (e) {
      log.ppe(e, func);
      throw e;
    }

    log.api(`${func}: result`, result);

	logger.debug(`<<< Exiting constraintList(args=${args})`);
    return result;
  }
}
export default Vitess;
