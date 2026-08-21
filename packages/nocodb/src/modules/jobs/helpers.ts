import debug from 'debug';
const logger = new Logger('CacheMgr');
import { JOBS_QUEUE } from '~/interface/Jobs';

const debugLog = debug('nc:jobs:timings');

export type NocoHrTime = {
  hrTime: [number, number];
  totalHrTime: bigint;
};

export const initTime = () => {
logger.debug('>>> Entering initTime()');
logger.debug('<<< Exiting initTime()');
  return {
    hrTime: process.hrtime(),
    totalHrTime: process.hrtime.bigint(),
  } as NocoHrTime;
};

export const elapsedTime = (
  time: NocoHrTime,
  label?: string,
  context?: string,
) => {
logger.debug(`>>> Entering elapsedTime(time=${time},label=${label},context=${context})`);
  const elapsedS = process.hrtime(time.hrTime)[0].toFixed(3);
  const elapsedMs = process.hrtime(time.hrTime)[1] / 1000000;
logger.debug(`elapsedTime(time=${time},label=${label},context=${context}): elapsedS → ${elapsedS}`);
logger.debug(`elapsedTime(time=${time},label=${label},context=${context}): elapsedMs → ${elapsedMs}`);

  const totalS =
    (process.hrtime.bigint() - time.totalHrTime) /
    BigInt(1000) /
    BigInt(1000) /
    BigInt(1000);

  if (label)
    debugLog(
      `${label}: ${elapsedS}s ${elapsedMs}ms; t=${totalS}s`,
      `${JOBS_QUEUE}${context ? `:${context}` : ''}`,
    );
  time.hrTime = process.hrtime();
logger.debug(`<<< Exiting elapsedTime(time=${time},label=${label},context=${context})`);
};
