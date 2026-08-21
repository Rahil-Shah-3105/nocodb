import dayjs from 'dayjs';
const logger = new Logger('CacheMgr');

const getUniqFilenamePrefix = function () {
logger.debug('>>> Entering getUniqFilenamePrefix()');
logger.debug('<<< Exiting getUniqFilenamePrefix()');
  return dayjs().format('YYYYMMDD_HHmmssSSS');
};

const getFilenameForUp = function (prefix) {
logger.debug(`>>> Entering getFilenameForUp(prefix=${prefix})`);
logger.debug(`<<< Exiting getFilenameForUp(prefix=${prefix})`);
  return prefix + '.up.sql';
};

const getFilenameForDown = function (prefix) {
logger.debug(`>>> Entering getFilenameForDown(prefix=${prefix})`);
logger.debug(`<<< Exiting getFilenameForDown(prefix=${prefix})`);
  return prefix + '.down.sql';
};

export { getUniqFilenamePrefix, getFilenameForUp, getFilenameForDown };
