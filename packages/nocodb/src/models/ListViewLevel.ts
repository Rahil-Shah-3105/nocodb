import type { ListViewLevelType } from 'nocodb-sdk';
const logger = new Logger('CacheMgr');

export default class ListViewLevel implements ListViewLevelType {
  id: string;

  constructor(data: ListViewLevel) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async get(..._args) {
	logger.debug(`>>> Entering get(_args=${_args})`);
	logger.debug(`<<< Exiting get(_args=${_args})`);
    return null;
  }

  static async list(..._args) {
	logger.debug(`>>> Entering list(_args=${_args})`);
	logger.debug(`<<< Exiting list(_args=${_args})`);
    return [];
  }

  static async insert(..._args) {
	logger.debug(`>>> Entering insert(_args=${_args})`);
	logger.debug(`<<< Exiting insert(_args=${_args})`);
    return null;
  }

  static async update(..._args) {
	logger.debug(`>>> Entering update(_args=${_args})`);
	logger.debug(`<<< Exiting update(_args=${_args})`);
    return null;
  }

  static async delete(..._args) {
	logger.debug(`>>> Entering delete(_args=${_args})`);
	logger.debug(`<<< Exiting delete(_args=${_args})`);
    return null;
  }

  static async bulkInsertOrUpdate(..._args) {
	logger.debug(`>>> Entering bulkInsertOrUpdate(_args=${_args})`);
	logger.debug(`<<< Exiting bulkInsertOrUpdate(_args=${_args})`);
    return [];
  }
}
