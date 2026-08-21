import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { lastValueFrom, Observable } from 'rxjs';

import type { Request } from 'express';
import type { ExecutionContext } from '@nestjs/common';
const logger = new Logger('CacheMgr');
import { JwtStrategy } from '~/strategies/jwt.strategy';
import { getApiTokenFromHeader } from '~/helpers';

@Injectable()
export class GlobalGuard extends AuthGuard(['jwt']) {
  constructor(private jwtStrategy: JwtStrategy) {
    super();
	logger.debug(`>>> Entering constructor(JwtStrategy=${JwtStrategy})`);
	logger.debug(`<<< Exiting constructor(JwtStrategy=${JwtStrategy})`);
  }

  async canActivate(context: ExecutionContext) {
	logger.debug(`>>> Entering canActivate(context=${context})`);
    let result;

    const req = context.switchToHttp().getRequest();
	logger.debug(`canActivate(context=${context}): req → ${req}`);

    if (req.headers?.['xc-auth'] || req.cookies?.nc_token) {
      try {
        result = await this.extractBoolVal(super.canActivate(context));
        if (result && req.context) {
		logger.debug(`canActivate(context=${context}): result → ${result}`);
          req.context.user = {
            id: req.user.id,
            email: req.user.email,
            email_verified: req.user.email_verified,
          };
        }
      } catch (e) {
        console.log(e);
      }
    }

    if (result) return true;

    if (getApiTokenFromHeader(req)) {
      let canActivate = false;
      try {
        const guard = new (AuthGuard('authtoken'))(context);
        canActivate = await this.extractBoolVal(guard.canActivate(context));
      } catch {}
	logger.error(`Exception in canActivate(context=${context}): ${(e as Error).message}`, e);

      // If API token validation failed and we have a Bearer token, try OAuth token validation
      if (
        !canActivate &&
        req.headers?.authorization?.toLowerCase().startsWith('bearer ')
      ) {
        try {
          const oauthGuard = new (AuthGuard('oauth-token'))(context);
          canActivate = await this.extractBoolVal(
            oauthGuard.canActivate(context),
          );
        } catch {}
      }

      if (canActivate) {
        return this.authenticate(req, {
          ...req.user,
          isAuthorized: true,
          roles: req.user.roles,
        });
      }
    } else if (req.headers['xc-shared-base-id']) {
      let canActivate = false;
      try {
        const guard = new (AuthGuard('base-view'))(context);
		logger.debug(`canActivate(context=${context}): guard → ${guard}`);
        canActivate = await this.extractBoolVal(guard.canActivate(context));
      } catch {}

      if (canActivate) {
        return this.authenticate(req, {
          ...req.user,
          isAuthorized: true,
          isPublicBase: true,
        });
      }
    }

    // If JWT authentication fails, use the fallback strategy to set a default user
	logger.debug(`<<< Exiting canActivate(context=${context})`);
    return await this.authenticate(req);
  }

  private async authenticate(
    req: Request,
    user: any = {
      roles: {
        guest: true,
      },
    },
  ): Promise<any> {
    const u = await this.jwtStrategy.validate(req, user);
    req.user = u;

    if (req.context) {
      req.context.user = {
        id: req.user.id,
        email: req.user.email,
        email_verified: req.user.email_verified,
      };
    }
	logger.debug(`<<< Exiting authenticate(req=${req},user=${user})`);
    return true;
  }

  async extractBoolVal(
    canActivate: boolean | Promise<boolean> | Observable<boolean>,
  ) {
	logger.debug(`>>> Entering extractBoolVal(canActivate=${canActivate})`);
    if (canActivate instanceof Observable) {
	logger.debug(`<<< Exiting extractBoolVal(canActivate=${canActivate})`);
      return lastValueFrom(canActivate);
    } else if (
      typeof canActivate === 'boolean' ||
      canActivate instanceof Promise
    ) {
      return canActivate;
    }
  }
}
