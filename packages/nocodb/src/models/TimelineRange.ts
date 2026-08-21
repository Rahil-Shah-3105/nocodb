import type { TimelineRangeType } from 'nocodb-sdk';
const logger = new Logger('CacheMgr');

export default class TimelineRange implements TimelineRangeType {
  id?: string;
  fk_from_column_id?: string;
  fk_to_column_id?: string;
  fk_workspace_id?: string;
  base_id?: string;
  fk_view_id?: string;

  constructor(data: Partial<TimelineRange>) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async bulkInsert(..._args) {
	logger.debug(`>>> Entering bulkInsert(_args=${_args})`);
	logger.debug(`<<< Exiting bulkInsert(_args=${_args})`);
    return false;
  }

  public static async read(..._args) {
	logger.debug(`>>> Entering read(_args=${_args})`);
	logger.debug(`<<< Exiting read(_args=${_args})`);
    return null;
  }

  public static async delete(..._args) {
	logger.debug(`>>> Entering delete(_args=${_args})`);
	logger.debug(`<<< Exiting delete(_args=${_args})`);
    return false;
  }

  public static async find(..._args) {
	logger.debug(`>>> Entering find(_args=${_args})`);
	logger.debug(`<<< Exiting find(_args=${_args})`);
    return null;
  }

  public static async IsColumnBeingUsedAsRange(..._args) {
	logger.debug(`>>> Entering IsColumnBeingUsedAsRange(_args=${_args})`);
	logger.debug(`<<< Exiting IsColumnBeingUsedAsRange(_args=${_args})`);
    return [];
  }
}
