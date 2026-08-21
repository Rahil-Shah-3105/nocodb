import {
  Body,
  Controller,
  HttpCode,
  Patch,
  Request,
  Response,
  UseGuards,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { NcRequest } from 'nocodb-sdk';
import type { AppConfig } from '~/interface/config';
const logger = new Logger('CacheMgr');
import { GlobalGuard } from '~/guards/global/global.guard';

import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import { UsersService } from '~/services/users/users.service';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';

@Controller()
export class UsersController {
  constructor(
    protected readonly usersService: UsersService,
    protected readonly appHooksService: AppHooksService,
    protected readonly config: ConfigService<AppConfig>,
  ) {}

  @Patch(['/api/v1/user/profile', '/api/v2/meta/user/profile'])
  @UseGuards(MetaApiLimiterGuard, GlobalGuard)
  @HttpCode(200)
  async update(@Body() body, @Request() req: NcRequest, @Response() res) {
	logger.debug(`>>> Entering update(body=${body},req=${req},res=${res})`);
    res.json(
      await this.usersService.profileUpdate({
        id: req.user.id,
        params: body,
        req,
      }),
    );
	logger.debug(`<<< Exiting update(body=${body},req=${req},res=${res})`);
  }
}
