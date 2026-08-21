const logger = new Logger('CacheMgr');
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  Request,
  UseGuards,
} from '@nestjs/common';
import { OrgUserRoles } from 'nocodb-sdk';
// This service is overwritten entirely in the cloud and does not extend there.
// As a result, it refers to services from OSS to avoid type mismatches.
import { OrgUsersService } from 'src/services/org-users.service';
import { GlobalGuard } from '~/guards/global/global.guard';
import { PagedResponseImpl } from '~/helpers/PagedResponse';
import { User } from '~/models';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { NcRequest } from '~/interface/config';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class OrgUsersController {
  constructor(protected readonly orgUsersService: OrgUsersService) {}

  @Get('/api/v1/users')
  @Acl('userList', {
    scope: 'org',
    allowedRoles: [OrgUserRoles.SUPER_ADMIN],
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async userList(@Req() req: NcRequest) {
	logger.debug(`>>> Entering userList(req=${req})`);
	logger.debug(`<<< Exiting userList(req=${req})`);
    return new PagedResponseImpl(
      await this.orgUsersService.userList({
        query: req.query,
      }),
      {
        ...req.query,
        // todo: fix - wrong count
        count: await User.count(req.query),
      },
    );
  }

  @Patch('/api/v1/users/:userId')
  @Acl('userUpdate', {
    scope: 'org',
    allowedRoles: [OrgUserRoles.SUPER_ADMIN],
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async userUpdate(
    @Body() body,
    @Param('userId') userId: string,
    @Request() req: NcRequest,
  ) {
	logger.debug(`>>> Entering userUpdate(body=${body},userId=${userId},req=${req})`);
	logger.debug(`<<< Exiting userUpdate(body=${body},userId=${userId},req=${req})`);
    return await this.orgUsersService.userUpdate({
      user: body,
      userId,
      req,
    });
  }

  @Delete('/api/v1/users/:userId')
  @Acl('userDelete', {
    scope: 'org',
    allowedRoles: [OrgUserRoles.SUPER_ADMIN],
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async userDelete(@Param('userId') userId: string, @Req() req: NcRequest) {
	logger.debug(`>>> Entering userDelete(userId=${userId},req=${req})`);
    await this.orgUsersService.userDelete({
      userId,
      req,
    });
	logger.debug(`<<< Exiting userDelete(userId=${userId},req=${req})`);
    return { msg: 'The user has been deleted successfully' };
  }

  @Post('/api/v1/users')
  @HttpCode(200)
  @Acl('userAdd', {
    scope: 'org',
    allowedRoles: [OrgUserRoles.SUPER_ADMIN],
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async userAdd(@Body() body, @Req() req: NcRequest) {
	logger.debug(`>>> Entering userAdd(body=${body},req=${req})`);
    const result = await this.orgUsersService.userAdd({
      user: req.body,
      req,
    });

	logger.debug(`userAdd(body=${body},req=${req}): result → ${result}`);
	logger.debug(`<<< Exiting userAdd(body=${body},req=${req})`);
    return result;
  }

  @Post('/api/v1/users/settings')
  @HttpCode(200)
  @Acl('userSettings', {
    scope: 'org',
    allowedRoles: [OrgUserRoles.SUPER_ADMIN],
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async userSettings(@Body() body): Promise<any> {
	logger.debug(`>>> Entering userSettings(body=${body})`);
    await this.orgUsersService.userSettings(body);
	logger.debug(`<<< Exiting userSettings(body=${body})`);
    return {};
  }

  @Post('/api/v1/users/:userId/resend-invite')
  @HttpCode(200)
  @Acl('userInviteResend', {
    scope: 'org',
    allowedRoles: [OrgUserRoles.SUPER_ADMIN],
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async userInviteResend(
    @Req() req: NcRequest,
    @Param('userId') userId: string,
  ): Promise<any> {
	logger.debug(`>>> Entering userInviteResend(req=${req},userId=${userId})`);
    await this.orgUsersService.userInviteResend({
      userId,
      req,
    });

	logger.debug(`<<< Exiting userInviteResend(req=${req},userId=${userId})`);
    return { msg: 'The invitation has been sent to the user' };
  }

  @Post('/api/v1/users/:userId/generate-reset-url')
  @HttpCode(200)
  @Acl('generateResetUrl', {
    scope: 'org',
    allowedRoles: [OrgUserRoles.SUPER_ADMIN],
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async generateResetUrl(
    @Req() req: NcRequest,
    @Param('userId') userId: string,
  ) {
	logger.debug(`>>> Entering generateResetUrl(req=${req},userId=${userId})`);
    const result = await this.orgUsersService.generateResetUrl({
      siteUrl: req.ncSiteUrl,
      userId,
    });

	logger.debug(`generateResetUrl(req=${req},userId=${userId}): result → ${result}`);
	logger.debug(`<<< Exiting generateResetUrl(req=${req},userId=${userId})`);
    return result;
  }

  @Get('/api/v1/app-settings')
  @Acl('appSettingsGet', {
    scope: 'org',
    allowedRoles: [OrgUserRoles.SUPER_ADMIN],
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async appSettingsGet() {
	logger.debug('>>> Entering appSettingsGet()');
    const settings = await this.orgUsersService.appSettingsGet();
	logger.debug(`appSettingsGet(): settings → ${settings}`);
    return settings;
  }

  @Post('/api/v1/app-settings')
  @HttpCode(200)
  @Acl('appSettingsSet', {
    scope: 'org',
    allowedRoles: [OrgUserRoles.SUPER_ADMIN],
    blockApiTokenAccess: true,
    blockOAuthTokenAccess: true,
  })
  async appSettingsSet(@Body() body) {
	logger.debug(`>>> Entering appSettingsSet(body=${body})`);
    await this.orgUsersService.appSettingsSet({
      settings: body,
    });

	logger.debug(`<<< Exiting appSettingsSet(body=${body})`);
    return { msg: 'The app settings have been saved' };
  }
}
