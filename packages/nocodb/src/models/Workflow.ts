const logger = new Logger('CacheMgr');
export default class Workflow {
  constructor(_workflow: any) {
	logger.debug(`>>> Entering constructor(_workflow=${_workflow})`);
    Object.assign(this, _workflow);
	logger.debug(`<<< Exiting constructor(_workflow=${_workflow})`);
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

  public static async insert(..._args: any) {
	logger.debug(`>>> Entering insert(_args=${_args})`);
	logger.debug(`<<< Exiting insert(_args=${_args})`);
    return null;
  }

  public static async update(..._args: any) {
	logger.debug(`>>> Entering update(_args=${_args})`);
	logger.debug(`<<< Exiting update(_args=${_args})`);
    return null;
  }

  static async softDelete(..._args: any) {}

  static async delete(..._args: any) {
	logger.debug(`>>> Entering delete(_args=${_args})`);
	logger.debug(`<<< Exiting delete(_args=${_args})`);
    return null;
  }

  public static async findByTrigger(..._args: any) {
	logger.debug(`>>> Entering findByTrigger(_args=${_args})`);
	logger.debug(`<<< Exiting findByTrigger(_args=${_args})`);
    return [];
  }
}
