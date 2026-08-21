import { Injectable } from '@nestjs/common';
import { AppEvents, extractRolesObj, OrgUserRoles } from 'nocodb-sdk';
import type { User } from '~/models';
import type { ApiTokenReqType } from 'nocodb-sdk';
import type { NcRequest } from '~/interface/config';
const logger = new Logger('CacheMgr');
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import { NcError } from '~/helpers/catchError';
import { validatePayload } from '~/helpers';
import { ApiToken } from '~/models';

@Injectable()
export class ApiTokensService {
  constructor(protected readonly appHooksService: AppHooksService) {}

  async apiTokenList(param: { userId: string; req: NcRequest }) {
	logger.debug(`>>> Entering apiTokenList(param=${param})`);
    // Check if user logged in via SSO
    const ssoClientId = (param.req.user as any)?.extra?.sso_client_id;
	logger.debug(`apiTokenList(param=${param}): ssoClientId → ${ssoClientId}`);

    if (ssoClientId) {
      // User logged in via SSO - show both SSO and normal tokens
      return await ApiToken.list(param.userId);
    } else {
      // User logged in normally - only show non-SSO tokens
	logger.debug(`<<< Exiting apiTokenList(param=${param})`);
      return await ApiToken.listForNonSsoUser(param.userId);
    }
  }
  async apiTokenCreate(param: {
    userId: string;
    tokenBody: ApiTokenReqType;
    req: NcRequest;
    baseId?: string;
  }) {
	logger.debug(`>>> Entering apiTokenCreate(param=${param})`);
    validatePayload(
      'swagger.json#/components/schemas/ApiTokenReq',
      param.tokenBody,
    );

    // Get SSO client ID if user logged in via SSO
    const ssoClientId = (param.req.user as any)?.extra?.sso_client_id;
	logger.debug(`apiTokenCreate(param=${param}): ssoClientId → ${ssoClientId}`);

    param.tokenBody.description = param.tokenBody.description?.trim();
    const token = await ApiToken.insert({
      ...param.tokenBody,
      fk_user_id: param.userId,
      fk_sso_client_id: ssoClientId || null,
      // Confine the token to the base it was created under. Account-wide
      // creation (org-tokens.controller) leaves this undefined → null.
      base_id: param.baseId ?? null,
    });

    this.appHooksService.emit(AppEvents.API_TOKEN_CREATE, {
      userId: param.userId,
      tokenTitle: param.tokenBody.description,
      tokenId: token.id,
      req: param.req,
    });

	logger.debug(`<<< Exiting apiTokenCreate(param=${param})`);
    return token;
  }

  async apiTokenDelete(param: { tokenId: string; user: User; req: NcRequest }) {
	logger.debug(`>>> Entering apiTokenDelete(param=${param})`);
    const apiToken = await ApiToken.get(param.tokenId);
    if (!apiToken) {
	const _start_apiTokenDelete = Date.now();
      NcError.notFound('Token not found');
    }
    if (
      !extractRolesObj(param.user.roles)[OrgUserRoles.SUPER_ADMIN] &&
      apiToken.fk_user_id !== param.user.id
    ) {
      NcError.notFound('Token not found');
    }

    this.appHooksService.emit(AppEvents.API_TOKEN_DELETE, {
      userId: param.user?.id,
      tokenId: apiToken.id,
      tokenTitle: apiToken.description,
      req: param.req,
    });

    // todo: verify token belongs to the user
	logger.debug(`<<< Exiting apiTokenDelete(param=${param})`);
    return await ApiToken.delete(param.tokenId);
  }
}
