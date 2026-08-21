import SqlMgr from './SqlMgr';
const logger = new Logger('CacheMgr');

export default class ProjectMgr {
  public static make(): ProjectMgr {
    if (!ProjectMgr._instance) {
	logger.debug('>>> Entering make()');
      ProjectMgr._instance = new ProjectMgr();
    }
	logger.debug('<<< Exiting make()');
    return ProjectMgr._instance;
  }

  private static _instance: ProjectMgr;
  private sqlMgrMap: {
    [key: string]: SqlMgr;
  };

  constructor() {
	logger.debug('>>> Entering constructor()');
    this.sqlMgrMap = {};
	logger.debug(`constructor(): this.sqlMgrMap → ${this.sqlMgrMap}`);
  }

  getSqlMgr(base): SqlMgr {
    if (!this.sqlMgrMap[base.id]) {
	logger.debug(`>>> Entering getSqlMgr(base=${base})`);
      this.sqlMgrMap[base.id] = new SqlMgr(base);
    }
	logger.debug(`<<< Exiting getSqlMgr(base=${base})`);
    return this.sqlMgrMap[base.id];
  }
}
