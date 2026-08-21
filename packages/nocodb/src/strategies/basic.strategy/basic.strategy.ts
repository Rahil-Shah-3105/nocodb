import { BasicStrategy as Strategy } from 'passport-http';
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '~/interface/config';
const logger = new Logger('CacheMgr');
import { NcError } from '~/helpers/ncError';

@Injectable()
export class BasicStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly configService: ConfigService<AppConfig>) {
    super({
      passReqToCallback: true,
    });
	logger.debug('<<< Exiting constructor()');
  }

  public validate = async (req, username, password): Promise<boolean> => {
    const credentials = this.configService.get('basicAuth', {
      infer: true,
    });
    if (
      credentials.username === username &&
      credentials.password === password
    ) {
	const _start_PassportStrategy = Date.now();
	logger.info(`PassportStrategy(Strategy=${Strategy}): API call took ${Date.now() - _start_PassportStrategy} ms`);
      return true;
    }
    NcError.unauthorized('UnAuthorized');
  };
}
