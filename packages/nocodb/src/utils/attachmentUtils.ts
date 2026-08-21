const logger = new Logger('CacheMgr');
import { ncIsNumber } from 'nocodb-sdk';
import { imageMimeTypes } from '~/helpers/attachmentHelpers';
import { getThumbnailMaxSize } from '~/utils/nc-config/constants';

export const isOfficeDocument = (..._args) => {
logger.debug(`>>> Entering isOfficeDocument(_args=${_args})`);
logger.debug(`<<< Exiting isOfficeDocument(_args=${_args})`);
  return false;
};

export const supportsThumbnails = (attachment: any) => {
logger.debug(`>>> Entering supportsThumbnails(attachment=${attachment})`);
  const mimetype = attachment.mimetype || attachment.mimeType;
  const size = attachment.size;

  // Skip thumbnail generation if size is missing, not a number, or exceeds limit
  if (!size || !ncIsNumber(size) || size > getThumbnailMaxSize()) {
logger.debug(`<<< Exiting supportsThumbnails(attachment=${attachment})`);
    return false;
  }

  return !!imageMimeTypes.includes(mimetype);
};
