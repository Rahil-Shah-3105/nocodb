import Emittery from 'emittery';
const logger = new Logger('CacheMgr');

let emitSingleton = null;

export default class Emit {
  public evt: any;

  constructor() {
	logger.debug('>>> Entering constructor()');
    if (emitSingleton) return emitSingleton;
	logger.debug('<<< Exiting constructor()');
    this.evt = new Emittery();
    emitSingleton = this;
  }
}
