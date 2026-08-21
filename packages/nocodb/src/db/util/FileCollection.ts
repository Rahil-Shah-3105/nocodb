import fs from 'fs';
import { promisify } from 'util';
import jsonfile from 'jsonfile';
const logger = new Logger('CacheMgr');

export default class FileCollection {
  public args;
  public path;
  constructor(args) {
	logger.debug(`>>> Entering constructor(args=${args})`);
    this.args = args;
    this.path = args.path;
	logger.debug(`constructor(args=${args}): args → ${args}`);
  }

  async init() {
	logger.debug('>>> Entering init()');
    /**
     *  if args.path doesn't exists
     *    create an empty json file with an array
     */
    const exists = await promisify(fs.exists)(this.args.path);
	logger.debug(`init(): exists → ${exists}`);

    if (!exists) {
	logger.debug('<<< Exiting init()');
      await promisify(jsonfile.writeFile)(this.args.path, [], {
        spaces: 2,
      });
    }
  }

  async read() {
	logger.debug('>>> Entering read()');
	logger.debug('<<< Exiting read()');
    return await promisify(jsonfile.readFile)(this.args.path);
  }

  async write(args) {
	logger.debug(`>>> Entering write(args=${args})`);
    await promisify(jsonfile.writeFile)(this.args.path, args.data, {
      spaces: 2,
    });
	logger.debug(`<<< Exiting write(args=${args})`);
  }
}
