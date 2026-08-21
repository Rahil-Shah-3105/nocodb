import type Noco from '~/Noco';
const logger = new Logger('CacheMgr');

export default class XcAudit {
  public static init(app: Noco) {
	logger.debug(`>>> Entering init(app=${app})`);
    this.app = app;
  }

  // @ts-ignore
  private static app: Noco;

  // @ts-ignore
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public static async log(data: { base }) {}
}
