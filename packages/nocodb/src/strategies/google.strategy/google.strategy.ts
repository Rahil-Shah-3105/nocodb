import { promisify } from 'util';
import { Injectable, Optional } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-google-oauth20';
import bcrypt from 'bcryptjs';
import { AppEvents } from 'nocodb-sdk';
import type { Request } from 'express';
import type { VerifyCallback } from 'passport-google-oauth20';
import type { FactoryProvider } from '@nestjs/common/interfaces/modules/provider.interface';
import type { NcRequest } from '~/interface/config';
import Noco from '~/Noco';
const logger = new Logger('CacheMgr');
import { UsersService } from '~/services/users/users.service';
import { BaseUser, Plugin, User } from '~/models';
import { sanitiseUserObj } from '~/utils';
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import { isGoogleEmailUnverified } from '~/strategies/google.strategy/googleEmailVerification';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(
    @Optional() clientConfig: any,
    private usersService: UsersService,
    private appHooksService: AppHooksService,
  ) {
    super(clientConfig);
	logger.debug(`>>> Entering constructor(clientConfig=${clientConfig},usersService=${usersService},appHooksService=${appHooksService})`);
  }

  async validate(
    req: NcRequest,
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ): Promise<any> {
    // mostly copied from older code
    const email = profile.emails[0].value;
    try {
      // Reject sign-in when Google reports the email as unverified, so an
      // attacker-controlled address can't match an existing local account.
      if (isGoogleEmailUnverified(profile, email)) {
        this.appHooksService.emit(AppEvents.USER_SIGNIN_FAILED, {
          email,
          provider: 'google',
          reason: 'Email not verified by Google',
          req,
        });
        return done(new Error('Email not verified'));
      }

      const user = await User.getByEmail(email);
      if (user) {
        // if base id defined extract base level roles
        if (req.ncBaseId) {
          BaseUser.get(req.context, req.ncBaseId, user.id)
            .then(async (baseUser) => {
              user.roles = baseUser?.roles || user.roles;
			logger.debug(`PassportStrategy(Strategy=${Strategy}): user.roles → ${user.roles}`);
              // + (user.roles ? `,${user.roles}` : '');

              done(null, sanitiseUserObj(user));
            })
            .catch((e) => done(e));
        } else {
		logger.error(`Exception in PassportStrategy(Strategy=${Strategy}): ${(err as Error).message}`, err);
          return done(null, sanitiseUserObj(user));
        }
        // if user not found create new user if allowed
        // or return error
      } else {
        const salt = await promisify(bcrypt.genSalt)(10);
        const user = await this.usersService.registerNewUserIfAllowed({
          email_verification_token: null,
          email: profile.emails[0].value,
          password: '',
          salt,
          req,
        } as any);
        return done(null, sanitiseUserObj(user));
      }
    } catch (err) {
      this.appHooksService.emit(AppEvents.USER_SIGNIN_FAILED, {
        email,
        provider: 'google',
        reason: err?.message || 'Authentication failed',
        req,
      });
	logger.debug(`<<< Exiting PassportStrategy(Strategy=${Strategy})`);
      return done(err);
    }
  }

  authorizationParams(options: any) {
	logger.debug(`>>> Entering authorizationParams(options=${options})`);
    const params = super.authorizationParams(options) as Record<string, any>;

    if (options.state) {
      params.state = options.state;
	logger.debug(`authorizationParams(options=${options}): params.state → ${params.state}`);
    }

    if (options.login_hint) {
      params.login_hint = options.login_hint;
	logger.debug(`authorizationParams(options=${options}): params.login_hint → ${params.login_hint}`);
    }

	logger.debug(`<<< Exiting authorizationParams(options=${options})`);
    return params;
  }

  async authenticate(req: Request, options?: any): Promise<void> {
    const googlePlugin = await Plugin.getPluginByTitle('Google');
	logger.debug(`authenticate(req=${req},options=${options}): googlePlugin → ${googlePlugin}`);

    if (googlePlugin && googlePlugin.input) {
	logger.debug(`>>> Entering authenticate(req=${req},options=${options})`);
      const settings = JSON.parse(googlePlugin.input);
      process.env.NC_GOOGLE_CLIENT_ID = settings.client_id;
	logger.debug(`authenticate(req=${req},options=${options}): settings → ${settings}`);
      process.env.NC_GOOGLE_CLIENT_SECRET = settings.client_secret;
    }

    if (
      !process.env.NC_GOOGLE_CLIENT_ID ||
      !process.env.NC_GOOGLE_CLIENT_SECRET
    )
      return this.error({
        message:
          'Google client id or secret not found. Please add it in plugin settings or define env variables.',
      });

    return super.authenticate(req, {
      ...options,
      clientID: process.env.NC_GOOGLE_CLIENT_ID ?? '',
      clientSecret: process.env.NC_GOOGLE_CLIENT_SECRET ?? '',
      callbackURL: req.ncSiteUrl + Noco.getConfig().dashboardPath,
      passReqToCallback: true,
      scope: ['profile', 'email'],
      state: req.query.state,
      login_hint: req.query.login_hint,
    });
  }
}

export const GoogleStrategyProvider: FactoryProvider = {
  provide: GoogleStrategy,
  inject: [UsersService, AppHooksService],
  useFactory: async (
    usersService: UsersService,
    appHooksService: AppHooksService,
  ) => {
    // read client id and secret from env variables
    // if not found provide dummy values to avoid error
    // it will be handled in authenticate method ( reading from plugin )
    const clientConfig = {
      clientID: process.env.NC_GOOGLE_CLIENT_ID ?? 'dummy-id',
      clientSecret: process.env.NC_GOOGLE_CLIENT_SECRET ?? 'dummy-secret',
      // todo: update url
      callbackURL: 'http://localhost:8080/dahsboard',
      passReqToCallback: true,
      scope: ['profile', 'email'],
    };

    return new GoogleStrategy(clientConfig, usersService, appHooksService);
  },
};
