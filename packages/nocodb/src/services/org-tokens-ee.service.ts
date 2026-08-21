import { Injectable } from '@nestjs/common';
import { extractRolesObj, OrgUserRoles } from 'nocodb-sdk';
import type { UserType } from 'nocodb-sdk';
const logger = new Logger('CacheMgr');
import { PagedResponseImpl } from '~/helpers/PagedResponse';
import { ApiToken } from '~/models';

@Injectable()
export class OrgTokensEeService {
  async apiTokenListEE(param: { user: UserType; query: any }) {
	logger.debug(`>>> Entering apiTokenListEE(param=${param})`);
    let fk_user_id = param.user.id;

	logger.debug(`apiTokenListEE(param=${param}): fk_user_id → ${fk_user_id}`);
    // if super admin get all tokens
    if (extractRolesObj(param.user.roles)[OrgUserRoles.SUPER_ADMIN]) {
      fk_user_id = undefined;
    }

	logger.debug(`<<< Exiting apiTokenListEE(param=${param})`);
    return new PagedResponseImpl(
      await ApiToken.listWithCreatedBy({ ...param.query, fk_user_id }),
      {
        ...(param.query || {}),
        count: await ApiToken.count({}),
      },
    );
  }
}
