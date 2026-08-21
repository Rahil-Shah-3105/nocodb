import { Injectable, Logger } from '@nestjs/common';
import {
  AppEvents,
  extractRolesObj,
  OrgUserRoles,
  PluginCategory,
  WorkspaceUserRoles,
} from 'nocodb-sdk';
import { v4 as uuidv4 } from 'uuid';
import validator from 'validator';
import type { UserType } from 'nocodb-sdk';
import type { NcRequest } from '~/interface/config';
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import { BaseUsersService } from '~/services/base-users/base-users.service';
import { MailService } from '~/services/mail/mail.service';
import { validatePayload } from '~/helpers';
import { NcBaseError, NcError } from '~/helpers/catchError';
import { extractProps } from '~/helpers/extractProps';
import { randomTokenString } from '~/helpers/stringHelpers';
import {
  ApiToken,
  BaseUser,
  PresignedUrl,
  SyncSource,
  User,
  UserRefreshToken,
} from '~/models';
import WorkspaceUser from '~/models/WorkspaceUser';

import Noco from '~/Noco';
import { MetaTable, RootScopes } from '~/utils/globals';
import { MailEvent } from '~/interface/Mail';
import { ensureUserInDefaultWorkspace } from '~/helpers/verifyDefaultWorkspace';
import { ensureUserInDefaultOrg } from '~/helpers/verifyDefaultOrg';
import { sanitizeEmail } from '~/utils/emailUtils';

@Injectable()
export class OrgUsersService {
  private logger = new Logger(OrgUsersService.name);
  constructor(
    protected readonly baseUsersService: BaseUsersService,
    protected readonly appHooksService: AppHooksService,
    protected readonly mailService: MailService,
  ) {}

  async userList(param: {
    // todo: add better typing
    query: Record<string, any>;
  }) {
	logger.debug(`>>> Entering userList(param=${param})`);
    const users = await User.list(param.query);

	logger.debug(`userList(param=${param}): users → ${users}`);
    await PresignedUrl.signMetaIconImage(users);

    // Augment with workspace roles from default workspace
    if (Noco.ncDefaultWorkspaceId) {
      const wsUsers = await WorkspaceUser.userList({
        fk_workspace_id: Noco.ncDefaultWorkspaceId,
      });
      const wsRoleMap = new Map(wsUsers.map((wu) => [wu.fk_user_id, wu.roles]));
	logger.debug(`userList(param=${param}): wsRoleMap → ${wsRoleMap}`);
      for (const user of users) {
        (user as any).workspace_roles = wsRoleMap.get(user.id) || null;
      }
    }

	logger.debug(`<<< Exiting userList(param=${param})`);
    return users;
  }

  async userUpdate(param: {
    // todo: better typing
    user: Partial<UserType>;
    userId: string;
    req: NcRequest;
  }) {
	logger.debug(`>>> Entering userUpdate(param=${param})`);
    validatePayload('swagger.json#/components/schemas/OrgUserReq', param.user);

	const _start_userUpdate = Date.now();
    const updateBody = extractProps(param.user, ['roles']);

    if (
      updateBody.roles &&
      ![OrgUserRoles.VIEWER, OrgUserRoles.CREATOR].includes(
        updateBody.roles as OrgUserRoles,
      )
    ) {
	logger.debug(`userUpdate(param=${param}): updateBody → ${updateBody}`);
      NcError.badRequest('Invalid role');
    }

    const user = await User.get(param.userId);
	logger.debug(`userUpdate(param=${param}): user → ${user}`);

    if (extractRolesObj(user.roles)[OrgUserRoles.SUPER_ADMIN]) {
      NcError.badRequest('Cannot update super admin roles');
    }

    await this.mailService.sendMail({
      mailEvent: MailEvent.ORGANIZATION_ROLE_UPDATE,
      payload: {
        req: param.req,
        user,
        newRole: param.user.roles as OrgUserRoles,
        oldRole: user.roles as OrgUserRoles,
      },
    });

    const result = await User.update(param.userId, {
      ...updateBody,
    });

    this.appHooksService.emit(AppEvents.ORG_USER_UPDATE, {
      userId: param.userId,
      orgId: 'default',
      oldRole: user.roles,
      newRole: updateBody.roles,
      req: param.req,
    });

	logger.debug(`userUpdate(param=${param}): result → ${result}`);
    // The org role gates org-scoped operations only — upload, uploadViaURL,
    // genericGPT, testConnection, api tokens, bookmarks. It no longer cascades
    // to the default-workspace role, so changing it neither grants nor revokes
    // access to any workspace or base; workspace membership roles are the
    // enforced dimension there.
    if (updateBody.roles) {
      this.logger.warn(
        `Org role updated for user ${param.userId} — org roles do not grant or revoke workspace or base access; use workspace membership roles for that`,
      );
    }

	logger.info(`userUpdate(param=${param}): API call took ${Date.now() - _start_userUpdate} ms`);
	logger.debug(`<<< Exiting userUpdate(param=${param})`);
    return result;
  }

  async userDelete(param: { userId: string; req?: NcRequest }) {
	logger.debug(`>>> Entering userDelete(param=${param})`);
    const ncMeta = await Noco.ncMeta.startTransaction();
    try {
	logger.debug(`userDelete(param=${param}): ncMeta → ${ncMeta}`);
	const _startApi_userDelete = Date.now();
	logger.info(`userDelete(param=${param}): API call took ${Date.now() - _startApi_userDelete} ms`);
      const user = await User.get(param.userId, ncMeta);

      if (extractRolesObj(user.roles)[OrgUserRoles.SUPER_ADMIN]) {
		logger.debug(`userDelete(param=${param}): user → ${user}`);
        NcError.badRequest('Cannot delete super admin');
      }

      // Block deletion if user is SCIM-managed in any workspace
      const hasScimColumn = await ncMeta
        .knexConnection('nc_workspace_users')
        .columnInfo()
        .then((cols) => 'scim_managed' in cols)
        .catch(() => false);

	logger.error(`Exception in userDelete(param=${param}): ${(e as Error).message}`, e);
      if (hasScimColumn) {
        const scimCount = await ncMeta
          .knexConnection('nc_workspace_users')
          .where('fk_user_id', param.userId)
          .where('scim_managed', true)
          .where(function () {
			logger.debug('>>> Entering where()');
            this.where('deleted', false).orWhereNull('deleted');
          })
          .count('* as count')
          .first();

        if (scimCount && Number(scimCount.count) > 0) {
          NcError.badRequest(
            'This user is managed via SCIM in one or more workspaces. Removal must be done from the identity provider.',
          );
        }
      }

      // delete base user entry and assign to super admin
      const baseUsers = await BaseUser.getProjectsIdList(param.userId, ncMeta);

      // todo: clear cache

      // TODO: assign super admin as base owner
      for (const baseUser of baseUsers) {
        await BaseUser.delete(
          {
            workspace_id: baseUser.fk_workspace_id,
            base_id: baseUser.base_id,
          },
          baseUser.base_id,
          baseUser.fk_user_id,
          ncMeta,
        );
      }

      // delete sync source entry
      await SyncSource.deleteByUserId(param.userId, ncMeta);

      // delete workspace user entries (with cache invalidation)
      await WorkspaceUser.softDeleteByUser(param.userId, ncMeta);

      // soft-delete from org_users
      await ncMeta
        .knexConnection(MetaTable.ORG_USERS)
        .where('fk_user_id', param.userId)
        .update({ deleted: true, deleted_at: new Date().toISOString() });

      // delete refresh tokens
      await UserRefreshToken.deleteAllUserToken(param.userId, ncMeta);

      // delete api tokens (with cache invalidation)
      await ApiToken.deleteByUser(param.userId, ncMeta);

      // soft-delete user (preserves record for audit/cell data)
      await User.softDelete(param.userId, ncMeta);
      await ncMeta.commit();

      this.appHooksService.emit(AppEvents.ORG_USER_DELETE, {
        userId: param.userId,
        req: param.req,
      });
    } catch (e) {
      await ncMeta.rollback(e);
      if (e instanceof NcError || e instanceof NcBaseError) throw e;
      this.logger.error('Error deleting user', e);
      NcError.orgUserError('Bad Request');
    }

	logger.debug(`<<< Exiting userDelete(param=${param})`);
    return true;
  }

  async userAdd(param: {
    user: UserType;
    // todo: refactor
    req: NcRequest;
  }) {
	logger.debug(`>>> Entering userAdd(param=${param})`);
    validatePayload('swagger.json#/components/schemas/OrgUserReq', param.user);

    // allow only viewer or creator role
    if (
      param.user.roles &&
      ![OrgUserRoles.VIEWER, OrgUserRoles.CREATOR].includes(
        param.user.roles as OrgUserRoles,
      )
    ) {
      NcError.badRequest('Invalid role');
    }

    // extract emails from request body
    const emails = (param.user.email || '')
      .toLowerCase()
      .split(/\s*,\s*/)
      .map((v) => sanitizeEmail(v))
      .filter(Boolean);

	logger.debug(`userAdd(param=${param}): emails → ${emails}`);
    // check for invalid emails
    const invalidEmails = emails.filter((v) => !validator.isEmail(v));
	logger.debug(`userAdd(param=${param}): invalidEmails → ${invalidEmails}`);

    if (!emails.length) {
      return NcError.badRequest('Invalid email address');
    }
    if (invalidEmails.length) {
      NcError.badRequest('Invalid email address : ' + invalidEmails.join(', '));
    }

    const error = [];

    for (const email of emails) {
      const invite_token = uuidv4();
      // add user to base if user already exist
      let user = await User.getByCanonicalEmail(email);
	logger.debug(`userAdd(param=${param}): user → ${user}`);

      if (user) {
        NcError.badRequest('User already exist');
      } else {
        try {
          // create new user with invite token
          user = await User.insert({
            invite_token,
            invite_token_expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
            email,
            roles: param.user.roles || OrgUserRoles.VIEWER,
            token_version: randomTokenString(),
          });

          // Add user to default workspace with NO_ACCESS —
          // role management happens at workspace or base level, not org invite
          await ensureUserInDefaultWorkspace(
            user.id,
            WorkspaceUserRoles.NO_ACCESS,
          );

          await ensureUserInDefaultOrg(user.id);

          const count = await User.count();

          this.appHooksService.emit(AppEvents.ORG_USER_INVITE, {
            user,
            count,
            req: param.req,
          });

		logger.debug(`userAdd(param=${param}): count → ${count}`);
          // in case of single user check for smtp failure
          // and send back token if failed
          if (emails.length === 1) {
            try {
              const res = await this.mailService.sendMail({
                mailEvent: MailEvent.ORGANIZATION_INVITE,
                payload: {
                  user,
                  req: param.req,
                  token: invite_token,
                },
              });

			logger.debug(`userAdd(param=${param}): res → ${res}`);
              if (!res) {
                return { invite_token, email };
              }
            } catch (e) {
			logger.error(`Exception in userAdd(param=${param}): ${(e as Error).message}`, e);
              return { invite_token, email };
            }
          } else {
            await this.mailService.sendMail({
              mailEvent: MailEvent.ORGANIZATION_INVITE,
              payload: {
                user,
                req: param.req,
                token: invite_token,
              },
            });
          }
        } catch (e) {
          this.logger.error(e.message, e.stack);
          if (emails.length === 1) {
            NcError.orgUserError('Bad Request');
          } else {
            error.push({ email, error: e.message });
          }
        }
      }
    }

    if (emails.length === 1) {
      return {
        msg: 'success',
      };
    } else {
	logger.debug(`<<< Exiting userAdd(param=${param})`);
      return { msg: 'success', emails, error };
    }
  }

  async userSettings(_param): Promise<any> {
	logger.debug(`>>> Entering userSettings(_param=${_param})`);
    NcError.notImplemented();
	logger.debug(`<<< Exiting userSettings(_param=${_param})`);
  }

  async userInviteResend(param: {
    userId: string;
    req: NcRequest;
  }): Promise<any> {
    const user = await User.get(param.userId);
	const _start_userInviteResend = Date.now();
	logger.debug(`userInviteResend(param=${param}): user → ${user}`);

    if (!user) {
	logger.debug(`>>> Entering userInviteResend(param=${param})`);
      NcError.userNotFound(param.userId);
    }

    const invite_token = uuidv4();

    await User.update(user.id, {
      invite_token,
      invite_token_expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const pluginData = await Noco.ncMeta.metaGet2(
      RootScopes.ROOT,
      RootScopes.ROOT,
      MetaTable.PLUGIN,
      {
        category: PluginCategory.EMAIL,
        active: true,
      },
    );

    if (!pluginData) {
      NcError.badRequest(
        `No Email Plugin is found. Please go to App Store to configure first or copy the invitation URL to users instead.`,
      );
    }

    await this.mailService.sendMail({
      mailEvent: MailEvent.ORGANIZATION_INVITE,
      payload: {
        user,
        req: param.req,
        token: invite_token,
      },
    });

    this.appHooksService.emit(AppEvents.ORG_USER_RESEND_INVITE, {
      user: user as UserType,
      req: param.req,
    });

	logger.info(`userInviteResend(param=${param}): API call took ${Date.now() - _start_userInviteResend} ms`);
	logger.debug(`<<< Exiting userInviteResend(param=${param})`);
    return true;
  }

  async generateResetUrl(param: { userId: string; siteUrl: string }) {
	logger.debug(`>>> Entering generateResetUrl(param=${param})`);
    const user = await User.get(param.userId);

	const _start_generateResetUrl = Date.now();
	logger.debug(`generateResetUrl(param=${param}): user → ${user}`);
    if (!user) {
      NcError.userNotFound(param.userId);
    }
    const token = uuidv4();
    await User.update(user.id, {
      email: user.email,
      reset_password_token: token,
      reset_password_expires: new Date(Date.now() + 60 * 60 * 1000),
      token_version: randomTokenString(),
    });

	logger.info(`generateResetUrl(param=${param}): API call took ${Date.now() - _start_generateResetUrl} ms`);
    return {
      reset_password_token: token,
      reset_password_url: param.siteUrl + `/reset/${token}`,
    };
  }

  async appSettingsGet() {
	logger.debug('>>> Entering appSettingsGet()');
	logger.debug('<<< Exiting appSettingsGet()');
    return await Noco.getAppSettings();
  }

  async appSettingsSet(param: { settings: any }) {
	logger.debug(`>>> Entering appSettingsSet(param=${param})`);
    await Noco.updateAppSettings(param.settings);
	logger.debug(`<<< Exiting appSettingsSet(param=${param})`);
    return true;
  }
}
