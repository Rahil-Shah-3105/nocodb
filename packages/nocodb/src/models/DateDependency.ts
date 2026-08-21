const logger = new Logger('CacheMgr');
export default class DateDependency {
  constructor(data: any) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async get(..._args: any[]): Promise<any> {
	logger.debug(`>>> Entering get(_args=${_args})`);
	logger.debug(`<<< Exiting get(_args=${_args})`);
    return null;
  }

  public static async getByModelId(..._args: any[]): Promise<any> {
	logger.debug(`>>> Entering getByModelId(_args=${_args})`);
	logger.debug(`<<< Exiting getByModelId(_args=${_args})`);
    return null;
  }

  public static async getByGanttViewId(..._args: any[]): Promise<any> {
	logger.debug(`>>> Entering getByGanttViewId(_args=${_args})`);
	logger.debug(`<<< Exiting getByGanttViewId(_args=${_args})`);
    return null;
  }

  public static async insert(..._args: any[]): Promise<any> {
	logger.debug(`>>> Entering insert(_args=${_args})`);
	logger.debug(`<<< Exiting insert(_args=${_args})`);
    return null;
  }

  public static async update(..._args: any[]): Promise<any> {
	logger.debug(`>>> Entering update(_args=${_args})`);
	logger.debug(`<<< Exiting update(_args=${_args})`);
    return null;
  }

  public static async delete(..._args: any[]): Promise<void> {}

  public static async deleteByModelId(..._args: any[]): Promise<void> {}

  public static async deleteByGanttViewId(..._args: any[]): Promise<void> {}

  public static async isColumnUsed(..._args: any[]): Promise<boolean> {
	logger.debug(`>>> Entering isColumnUsed(_args=${_args})`);
	logger.debug(`<<< Exiting isColumnUsed(_args=${_args})`);
    return false;
  }

  public static async clearColumnRef(..._args: any[]): Promise<void> {}
}
