const logger = new Logger('CacheMgr');
export default class InterfacePage {
  constructor(data: any) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async get(..._args: any) {
	logger.debug(`>>> Entering get(_args=${_args})`);
	logger.debug(`<<< Exiting get(_args=${_args})`);
    return null;
  }

  public static async list(..._args: any) {
	logger.debug(`>>> Entering list(_args=${_args})`);
	logger.debug(`<<< Exiting list(_args=${_args})`);
    return [];
  }

  static async insert(..._args: any): Promise<InterfacePage> {
	logger.debug(`>>> Entering insert(_args=${_args})`);
	logger.debug(`<<< Exiting insert(_args=${_args})`);
    return null;
  }

  static async update(..._args: any): Promise<InterfacePage> {
	logger.debug(`>>> Entering update(_args=${_args})`);
	logger.debug(`<<< Exiting update(_args=${_args})`);
    return null;
  }

  static async softDelete(..._args: any) {}

  static async delete(..._args: any): Promise<void> {
	logger.debug(`>>> Entering delete(_args=${_args})`);
	logger.debug(`<<< Exiting delete(_args=${_args})`);
    return null;
  }
}
