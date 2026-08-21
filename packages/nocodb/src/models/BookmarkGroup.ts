const logger = new Logger('CacheMgr');
export default class BookmarkGroup {
  constructor(_data: any) {
	logger.debug(`>>> Entering constructor(_data=${_data})`);
    Object.assign(this, _data);
	logger.debug(`<<< Exiting constructor(_data=${_data})`);
  }

  public static async insert(..._args: any): Promise<any> {
	logger.debug(`>>> Entering insert(_args=${_args})`);
	logger.debug(`<<< Exiting insert(_args=${_args})`);
    return null;
  }

  public static async list(..._args: any): Promise<any[]> {
	logger.debug(`>>> Entering list(_args=${_args})`);
	logger.debug(`<<< Exiting list(_args=${_args})`);
    return [];
  }

  public static async get(..._args: any): Promise<any> {
	logger.debug(`>>> Entering get(_args=${_args})`);
	logger.debug(`<<< Exiting get(_args=${_args})`);
    return null;
  }

  public static async update(..._args: any): Promise<any> {
	logger.debug(`>>> Entering update(_args=${_args})`);
	logger.debug(`<<< Exiting update(_args=${_args})`);
    return null;
  }

  public static async delete(..._args: any): Promise<void> {}

  public static async getOrCreateUngrouped(..._args: any): Promise<any> {
	logger.debug(`>>> Entering getOrCreateUngrouped(_args=${_args})`);
	logger.debug(`<<< Exiting getOrCreateUngrouped(_args=${_args})`);
    return null;
  }
}
