const logger = new Logger('CacheMgr');
import { All, Controller, HttpCode, Req } from '@nestjs/common';
import { NcRequest } from 'nocodb-sdk';

const NOT_FOUND_PATH_PREFIX = '/api/v3/*';

@Controller()
export class NotFoundV3Controller {
  @All(NOT_FOUND_PATH_PREFIX)
  @HttpCode(404)
  async notFoundV3(@Req() req: NcRequest) {
	logger.debug(`>>> Entering notFoundV3(req=${req})`);
	logger.debug(`<<< Exiting notFoundV3(req=${req})`);
    return {
      error: 'NOT_FOUND',
      message: `Cannot ${req.method} ${req.path}`,
    };
  }
}
