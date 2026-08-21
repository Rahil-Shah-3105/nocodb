import type { NcContext } from '~/interface/config';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');

export default class Script {
  constructor(_unknown: any) {
	logger.debug(`>>> Entering constructor(_unknown=${_unknown})`);
    Object.assign(this, _unknown);
	logger.debug(`<<< Exiting constructor(_unknown=${_unknown})`);
  }

  public static async get(
    _context: NcContext,
    _param1: string,
    _includeDeleted = false,
    _ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering get(_context=${_context},_param1=${_param1},_includeDeleted=${_includeDeleted},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting get(_context=${_context},_param1=${_param1},_includeDeleted=${_includeDeleted},_ncMeta=${_ncMeta})`);
    return null;
  }

  public static async list(
    _context: NcContext,
    _param1: string,
    _includeDeleted = false,
    _ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering list(_context=${_context},_param1=${_param1},_includeDeleted=${_includeDeleted},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting list(_context=${_context},_param1=${_param1},_includeDeleted=${_includeDeleted},_ncMeta=${_ncMeta})`);
    return [];
  }

  static async softDelete(..._args: any) {}

  static async delete(
    _context: NcContext,
    _param1: any,
    _ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering delete(_context=${_context},_param1=${_param1},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting delete(_context=${_context},_param1=${_param1},_ncMeta=${_ncMeta})`);
    return true;
  }

  public static async update(
    _context: NcContext,
    _param1: string,
    _param2: Partial<any>,
    _ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering update(_context=${_context},_param1=${_param1},_param2=${_param2},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting update(_context=${_context},_param1=${_param1},_param2=${_param2},_ncMeta=${_ncMeta})`);
    return {};
  }

  public static async insert(
    _context: NcContext,
    _param1: string,
    _param2: Partial<any>,
    _ncMeta = Noco.ncMeta,
  ) {
	logger.debug(`>>> Entering insert(_context=${_context},_param1=${_param1},_param2=${_param2},_ncMeta=${_ncMeta})`);
	logger.debug(`<<< Exiting insert(_context=${_context},_param1=${_param1},_param2=${_param2},_ncMeta=${_ncMeta})`);
    return {};
  }
}
