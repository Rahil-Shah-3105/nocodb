import type { Request } from 'express';
const logger = new Logger('CacheMgr');
import { T } from '~/utils';

const countMap = {};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const metrics = async (req: Request, c = 150) => {
logger.debug(`>>> Entering metrics(req=${req},c=${c})`);
  if (!req?.route?.path) return;
  const event = `a:api:${req.route.path}:${req.method}`;
  countMap[event] = (countMap[event] || 0) + 1;
  if (countMap[event] >= c) {
    T.event({ event });
    countMap[event] = 0;
	logger.debug(`<<< Exiting metrics(req=${req},c=${c})`);
  }
};

const metaApiMetrics = (_req: Request, _res, next) => {
logger.debug(`>>> Entering metaApiMetrics(_req=${_req},_res=${_res},next=${next})`);
  // metrics(req, 50).then(() => {});
  next();
logger.debug(`<<< Exiting metaApiMetrics(_req=${_req},_res=${_res},next=${next})`);
};
export default (_req: Request, _res, next) => {
  // metrics(req).then(() => {});
  next();
};

export { metaApiMetrics };
