import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { extractRolesObj } from 'nocodb-sdk';
import * as ejs from 'ejs';
import { PresignedUrl } from 'src/models';
import type { AppConfig } from '~/interface/config';
const logger = new Logger('CacheMgr');

import { UsersService } from '~/services/users/users.service';
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import { clearAuthCookie, setAuthCookie } from '~/services/users/helpers';

import { GlobalGuard } from '~/guards/global/global.guard';
import { NcError } from '~/helpers/catchError';
import { ncSiteUrl } from '~/utils/envs';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { PublicApiLimiterGuard } from '~/guards/public-api-limiter.guard';
import { NcRequest } from '~/interface/config';

@Controller()
export class AuthController {
  constructor(
    protected readonly usersService: UsersService,
    protected readonly appHooksService: AppHooksService,
    protected readonly config: ConfigService<AppConfig>,
  ) {}

  @Post([
    '/auth/user/signup',
    '/api/v1/db/auth/user/signup',
    '/api/v1/auth/user/signup',
    '/api/v2/auth/user/signup',
  ])
  @UseGuards(PublicApiLimiterGuard)
  @HttpCode(200)
  async signup(@Req() req: NcRequest, @Res() res: Response): Promise<any> {
    if (this.config.get('auth', { infer: true }).disableEmailAuth) {
	logger.debug(`>>> Entering signup(req=${req},res=${res})`);
      NcError.forbidden('Email authentication is disabled');
    }
    const result = await this.usersService.signup({
      body: req.body,
      req,
      res,
    });
    if (result?.token) setAuthCookie(res, result.token);
	logger.debug(`signup(req=${req},res=${res}): result → ${result}`);
    res.json(result);
	logger.debug(`<<< Exiting signup(req=${req},res=${res})`);
  }

  @Post([
    '/auth/token/refresh',
    '/api/v1/db/auth/token/refresh',
    '/api/v1/auth/token/refresh',
    '/api/v2/auth/token/refresh',
  ])
  @UseGuards(PublicApiLimiterGuard)
  @HttpCode(200)
  async refreshToken(
    @Req() req: NcRequest,
    @Res() res: Response,
  ): Promise<any> {
	logger.debug(`>>> Entering refreshToken(req=${req},res=${res})`);
    const result = await this.usersService.refreshToken({
      body: req.body,
      req,
      res,
    });
    if (result?.token) setAuthCookie(res, result.token);
	logger.debug(`refreshToken(req=${req},res=${res}): result → ${result}`);
    res.json(result);
	logger.debug(`<<< Exiting refreshToken(req=${req},res=${res})`);
  }

  @Post([
    '/auth/user/signin',
    '/api/v1/db/auth/user/signin',
    '/api/v1/auth/user/signin',
    '/api/v2/auth/user/signin',
  ])
  @UseGuards(PublicApiLimiterGuard, AuthGuard('local'))
  @HttpCode(200)
  async signin(@Req() req: NcRequest, @Res() res: Response) {
	logger.debug(`>>> Entering signin(req=${req},res=${res})`);
    if (this.config.get('auth', { infer: true }).disableEmailAuth) {
      NcError.forbidden('Email authentication is disabled');
    }
    await this.setRefreshToken({ req, res });
    const result = await this.usersService.login(req.user, req);
	logger.debug(`signin(req=${req},res=${res}): result → ${result}`);
    setAuthCookie(res, result.token);
    res.json(result);
	logger.debug(`<<< Exiting signin(req=${req},res=${res})`);
  }

  @UseGuards(GlobalGuard)
  @Post(['/api/v1/auth/user/signout', '/api/v2/auth/user/signout'])
  @HttpCode(200)
  async signOut(@Req() req: NcRequest, @Res() res: Response): Promise<any> {
    if (!(req as any).isAuthenticated?.()) {
	logger.debug(`>>> Entering signOut(req=${req},res=${res})`);
      NcError.forbidden('Not allowed');
	logger.debug(`<<< Exiting signOut(req=${req},res=${res})`);
    }
    clearAuthCookie(res);
    res.json(
      await this.usersService.signOut({
        req,
        res,
      }),
    );
  }

  @Post(`/auth/google/genTokenByCode`)
  @HttpCode(200)
  @UseGuards(PublicApiLimiterGuard, AuthGuard('google'))
  async googleSignin(@Req() req: NcRequest, @Res() res: Response) {
	logger.debug(`>>> Entering googleSignin(req=${req},res=${res})`);
    await this.setRefreshToken({ req, res });
    const result = await this.usersService.login(req.user, req);
	logger.debug(`googleSignin(req=${req},res=${res}): result → ${result}`);
    setAuthCookie(res, result.token);
    res.json(result);
	logger.debug(`<<< Exiting googleSignin(req=${req},res=${res})`);
  }

  @Get('/auth/google')
  @UseGuards(PublicApiLimiterGuard, AuthGuard('google'))
  googleAuthenticate() {
	logger.debug('>>> Entering googleAuthenticate()');
    // google strategy will take care the request
	logger.debug('<<< Exiting googleAuthenticate()');
  }

  @Get([
    '/auth/user/me',
    '/api/v1/db/auth/user/me',
    '/api/v1/auth/user/me',
    '/api/v2/auth/user/me',
  ])
  @UseGuards(MetaApiLimiterGuard, GlobalGuard)
  async me(@Req() req: NcRequest) {
	logger.debug(`>>> Entering me(req=${req})`);
    // GlobalGuard silently falls back to a guest user when JWT validation
    // fails. If the caller supplied a JWT (xc-auth header or nc_token cookie)
    // and we ended up as guest, the token is invalid/expired — surface 401
    // so the client can refresh or sign out instead of consuming a guest
    // identity that flips the UI's session state mid-flight.
    if (
      (req.headers?.['xc-auth'] || req.cookies?.nc_token) &&
      (req.user as any)?.roles?.guest
    ) {
      NcError.unauthorized('Token Expired. Please login again.');
    }

    const user = {
      ...req.user,
      roles: extractRolesObj(req.user.roles),
      workspace_roles: extractRolesObj(req.user.workspace_roles),
      base_roles: extractRolesObj(req.user.base_roles),
    };

    await PresignedUrl.signMetaIconImage(user);

	logger.debug(`<<< Exiting me(req=${req})`);
    return user;
  }

  @Post([
    '/user/password/change',
    '/api/v1/db/auth/password/change',
    '/api/v1/auth/password/change',
    '/api/v2/auth/password/change',
  ])
  @UseGuards(MetaApiLimiterGuard, GlobalGuard)
  @Acl('passwordChange', {
    scope: 'org',
  })
  @HttpCode(200)
  async passwordChange(@Req() req: NcRequest, @Res() res): Promise<any> {
    if (!(req as any).isAuthenticated?.()) {
	logger.debug(`>>> Entering passwordChange(req=${req},res=${res})`);
      NcError.forbidden('Not allowed');
    }

    await this.usersService.passwordChange({
      user: req['user'],
      req,
      body: req.body,
    });

    // set new refresh token
    await this.setRefreshToken({ req, res });

    const loginResult = await this.usersService.login(req.user, req);
	logger.debug(`passwordChange(req=${req},res=${res}): loginResult → ${loginResult}`);
    setAuthCookie(res, loginResult.token);

    res.json({ msg: 'Password has been updated successfully' });
	logger.debug(`<<< Exiting passwordChange(req=${req},res=${res})`);
  }

  @Post([
    '/auth/password/forgot',
    '/api/v1/db/auth/password/forgot',
    '/api/v1/auth/password/forgot',
    '/api/v2/auth/password/forgot',
  ])
  @UseGuards(PublicApiLimiterGuard)
  @HttpCode(200)
  async passwordForgot(@Req() req: NcRequest): Promise<any> {
	logger.debug(`>>> Entering passwordForgot(req=${req})`);
    await this.usersService.passwordForgot({
      siteUrl: (req as any).ncSiteUrl,
      body: req.body,
      req,
    });

	logger.debug(`<<< Exiting passwordForgot(req=${req})`);
    return { msg: 'Please check your email to reset the password' };
  }

  @Post([
    '/auth/token/validate/:tokenId',
    '/api/v1/db/auth/token/validate/:tokenId',
    '/api/v1/auth/token/validate/:tokenId',
    '/api/v2/auth/token/validate/:tokenId',
  ])
  @UseGuards(PublicApiLimiterGuard)
  @HttpCode(200)
  async tokenValidate(@Param('tokenId') tokenId: string): Promise<any> {
    await this.usersService.tokenValidate({
      token: tokenId,
    });
    return { msg: 'Token has been validated successfully' };
  }

  @Post([
    '/auth/password/reset/:tokenId',
    '/api/v1/db/auth/password/reset/:tokenId',
    '/api/v1/auth/password/reset/:tokenId',
    '/api/v2/auth/password/reset/:tokenId',
  ])
  @UseGuards(PublicApiLimiterGuard)
  @HttpCode(200)
  async passwordReset(
    @Req() req: NcRequest,
    @Param('tokenId') tokenId: string,
    @Body() body: any,
  ): Promise<any> {
    await this.usersService.passwordReset({
      token: tokenId,
      body: body,
      req,
    });

    return { msg: 'Password has been reset successfully' };
  }

  @Post([
    '/api/v1/db/auth/email/validate/:tokenId',
    '/api/v1/auth/email/validate/:tokenId',
    '/api/v2/auth/email/validate/:tokenId',
  ])
  @UseGuards(PublicApiLimiterGuard)
  @HttpCode(200)
  async emailVerification(
    @Req() req: NcRequest,
    @Param('tokenId') tokenId: string,
  ): Promise<any> {
    await this.usersService.emailVerification({
      token: tokenId,
      req,
    });

    return { msg: 'Email has been verified successfully' };
  }

  @Get([
    '/api/v1/db/auth/password/reset/:tokenId',
    '/api/v2/db/auth/password/reset/:tokenId',
    '/auth/password/reset/:tokenId',
  ])
  @UseGuards(PublicApiLimiterGuard)
  async renderPasswordReset(
    @Req() req: NcRequest,
    @Res() res: Response,
    @Param('tokenId') tokenId: string,
  ): Promise<any> {
    try {
      res.send(
        ejs.render(
          (await import('~/modules/auth/ui/auth/resetPassword')).default,
          {
            ncPublicUrl: ncSiteUrl || '',
            token: tokenId,
            // Honor the configured site URL so the in-page API calls resolve
            // correctly when NocoDB is served from a sub-path / behind a
            // reverse proxy (e.g. https://example.com/noco). Falling back to
            // `/` keeps root deployments working. Used as `<%= baseUrl %>api/..`
            // so it must carry a single trailing slash.
            baseUrl: ncSiteUrl ? `${ncSiteUrl.replace(/\/+$/, '')}/` : `/`,
          },
        ),
      );
    } catch (e) {
      return res.status(400).json({ msg: e.message });
    }
  }

  async setRefreshToken({ res, req }) {
	logger.debug(`>>> Entering setRefreshToken(res=${res},req=${req})`);
    await this.usersService.setRefreshToken({ res, req });
	logger.debug(`<<< Exiting setRefreshToken(res=${res},req=${req})`);
  }
}
