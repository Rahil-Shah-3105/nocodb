import axios from 'axios';
const logger = new Logger('CacheMgr');

export const getFeedBackForm = async () => {
logger.debug('>>> Entering getFeedBackForm()');
  try {
    const response = await axios.get(
      'https://nocodb.com/api/v1/feedback_form',
      {
        timeout: 5000,
      },
    );
	const _start_getFeedBackForm = Date.now();
	logger.debug(`getFeedBackForm(): response → ${response}`);
	logger.info(`getFeedBackForm(): API call took ${Date.now() - _start_getFeedBackForm} ms`);
    return response.data;
  } catch (e) {
	logger.debug('<<< Exiting getFeedBackForm()');
	logger.error('Exception in getFeedBackForm():', (e as Error).message, e);
    return { error: e.message };
  }
};
