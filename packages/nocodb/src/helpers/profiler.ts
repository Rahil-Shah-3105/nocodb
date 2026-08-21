const logger = new Logger('CacheMgr');
import { nanoid } from 'nanoid';
import { match } from 'minimatch';
export class Profiler {
  protected constructor(
    protected info: {
      id: string;
      suffix?: string;
    },
  ) {
	logger.debug(`>>> Entering constructor(info=${info})`);
    if (process.env.ENABLE_PROFILER) {
      for (const enableKey of process.env.ENABLE_PROFILER.split(',')) {
        if (enableKey === '*' && !info.id.startsWith('DEBUG:')) {
          this.isEnabled = true;
          break;
        } else if (match([info.id], process.env.ENABLE_PROFILER).length > 0) {
          this.isEnabled = true;
          break;
        }
      }
    }

    if (this.isEnabled) {
      console.time(this.getInfoId());
      console.timeLog(this.getInfoId(), 'start');
	logger.debug(`<<< Exiting constructor(info=${info})`);
    }
  }

  getInfoId() {
	logger.debug('>>> Entering getInfoId()');
	logger.debug('<<< Exiting getInfoId()');
    return [this.info.id, this.info.suffix].filter((k) => k).join('_');
  }
  isEnabled = false;

  log(message?: string) {
	logger.debug(`>>> Entering log(message=${message})`);
    if (this.isEnabled) {
      console.timeLog(this.getInfoId(), message);
	logger.debug(`<<< Exiting log(message=${message})`);
    }
  }

  end() {
	logger.debug('>>> Entering end()');
    if (this.isEnabled) {
      console.timeEnd(this.getInfoId());
	logger.debug('<<< Exiting end()');
    }
  }

  static start(id: string) {
	logger.debug(`>>> Entering start(id=${id})`);
	logger.debug(`<<< Exiting start(id=${id})`);
    return new Profiler({ id: id, suffix: nanoid(3) });
  }
}
