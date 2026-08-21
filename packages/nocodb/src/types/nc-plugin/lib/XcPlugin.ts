import XcPluginHooks from './XcPluginHooks';
const logger = new Logger('CacheMgr');

abstract class XcPlugin extends XcPluginHooks {
  protected readonly app: any;
  public readonly config: any;

  constructor(app: any, config: any) {
    super();
	logger.debug(`>>> Entering constructor(app=${app},config=${config})`);
    this.app = app;
    this.config = config;
  }

  abstract init(config: any): Promise<any>;

  // public getHooks(): XcPluginHooks{
  //   return null;
  // }
}

export default XcPlugin;
