const logger = new Logger('CacheMgr');
import { All, Controller, HttpCode, Req } from '@nestjs/common';
import { NcRequest } from 'nocodb-sdk';
import { NcError } from 'src/helpers/catchError';

const V1_PATH_PREFIX = '/api/v1/*';
const V2_PATH_PREFIX = '/api/v2/*';
const NOT_FOUND_PATH_PREFIX = '/api/v:apiVersion(\\d+)/*';

@Controller()
export class ApiVersionNotFoundController {
  @All([V1_PATH_PREFIX, V2_PATH_PREFIX])
  @HttpCode(404)
  async apiVersion1And2NotFound(@Req() req: NcRequest) {
	logger.debug(`>>> Entering apiVersion1And2NotFound(req=${req})`);
    NcError.notFound(`Cannot ${req.method} ${req.path}`);
	logger.debug(`<<< Exiting apiVersion1And2NotFound(req=${req})`);
  }

  @All(NOT_FOUND_PATH_PREFIX)
  @HttpCode(404)
  async apiVersionNotFound() {
	logger.debug('>>> Entering apiVersionNotFound()');
	logger.debug('<<< Exiting apiVersionNotFound()');
    return {
      error: 'INVALID_API_VERSION',
      message: `API version unsupported`,
    };
  }
}
