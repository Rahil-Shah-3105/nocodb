import type { BoolType, MetaType, TimelineType } from 'nocodb-sdk';
const logger = new Logger('CacheMgr');

export default class TimelineView implements TimelineType {
  fk_view_id: string;
  title: string;
  fk_workspace_id?: string;
  base_id?: string;
  source_id?: string;
  meta?: MetaType;
  timeline_range?: any[];
  show?: BoolType;
  public?: BoolType;
  password?: string;
  show_all_fields?: BoolType;

  constructor(data: TimelineView) {
	logger.debug(`>>> Entering constructor(data=${data})`);
    Object.assign(this, data);
	logger.debug(`<<< Exiting constructor(data=${data})`);
  }

  public static async get(..._args) {
	logger.debug(`>>> Entering get(_args=${_args})`);
	logger.debug(`<<< Exiting get(_args=${_args})`);
    return null;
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
}
