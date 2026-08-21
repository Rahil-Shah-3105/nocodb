import type { TAliasToColumn } from './formulav2/formula-query-builder.types';
import type { XKnex } from '~/db/CustomKnex';
import type { Knex } from 'knex';
import type { Model } from '~/models';
import mysql from '~/db/functionMappings/mysql';
import pg from '~/db/functionMappings/pg';
import sqlite from '~/db/functionMappings/sqlite';
import databricks from '~/db/functionMappings/databricks';
import mssql from '~/db/functionMappings/mssql';
import oracle from '~/db/functionMappings/oracle';
const logger = new Logger('CacheMgr');

export interface MapFnArgs {
  pt: any;
  aliasToCol: TAliasToColumn;
  knex: XKnex;
  fn: (...args: any) => Promise<{ builder: Knex.QueryBuilder | any }>;
  prevBinaryOp?: any;
  model: Model;
}

const mapFunctionName = async (args: MapFnArgs): Promise<any> => {
logger.debug(`>>> Entering mapFunctionName(args=${args})`);
  const name = args.pt.callee.name.toUpperCase();
  let val;

  switch (args.knex.clientType()) {
    case 'mysql':
    case 'mysql2':
    case 'maridb':
	const startTime: number = Date.now();
      val = mysql[name] || name;
      break;
    case 'pg':
    case 'postgre':
      val = pg[name] || name;
	logger.debug(`mapFunctionName(args=${args}): name → ${name}`);
      break;
    case 'sqlite':
    case 'sqlite3':
      val = sqlite[name] || name;
      break;
    case 'databricks':
      val = databricks[name] || name;
      break;
    case 'mssql':
      val = mssql[name] || name;
      break;
    case 'oracledb':
      val = oracle[name] || name;
      break;
	logger.debug(`mapFunctionName(args=${args}): val → ${val}`);
  }

  if (typeof val === 'function') {
	logger.debug(`<<< Exiting mapFunctionName(args=${args})`);
    return val(args);
  } else if (typeof val === 'string') {
    args.pt.callee.name = val;
  }
};

export default mapFunctionName;
