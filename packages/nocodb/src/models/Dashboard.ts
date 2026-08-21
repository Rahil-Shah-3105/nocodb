const logger = new Logger('CacheMgr');
export default class Dashboard {
  constructor(data: Dashboard) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async get(..._args) {
	logger.debug(`>>> Entering get(_args=${_args})`);
	logger.debug(`<<< Exiting get(_args=${_args})`);
    return null;
  }

  public static async list(..._args) {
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

  static async softDelete(..._args) {}

  static async delete(..._args) {
	logger.debug(`>>> Entering delete(_args=${_args})`);
	logger.debug(`<<< Exiting delete(_args=${_args})`);
    return null;
  }

  async getWidgets(..._args) {
	logger.debug(`>>> Entering getWidgets(_args=${_args})`);
	logger.debug(`<<< Exiting getWidgets(_args=${_args})`);
    return [];
  }

  static async deleteByBaseId(..._args) {
	logger.debug(`>>> Entering deleteByBaseId(_args=${_args})`);
	logger.debug(`<<< Exiting deleteByBaseId(_args=${_args})`);
    return true;
  }
}
