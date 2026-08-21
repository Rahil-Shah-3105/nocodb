import { Controller, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import type { UserType } from 'nocodb-sdk';
const logger = new Logger('CacheMgr');
import { GlobalGuard } from '~/guards/global/global.guard';
import { CommandPaletteService } from '~/services/command-palette.service';
import { Acl } from '~/middlewares/extract-ids/extract-ids.middleware';
import { MetaApiLimiterGuard } from '~/guards/meta-api-limiter.guard';
import { NcRequest } from '~/interface/config';

@Controller()
@UseGuards(MetaApiLimiterGuard, GlobalGuard)
export class CommandPaletteController {
  constructor(private commandPaletteService: CommandPaletteService) {}

  @Post('/api/v1/command_palette')
  @Acl('commandPalette', {
    scope: 'org',
  })
  @HttpCode(200)
  async commandPalette(@Req() req: NcRequest) {
	logger.debug(`>>> Entering commandPalette(req=${req})`);
    const data = this.commandPaletteService.commandPalette({
      user: req?.user as UserType,
      body: req.body,
    });

	logger.debug(`commandPalette(req=${req}): data → ${data}`);
	logger.debug(`<<< Exiting commandPalette(req=${req})`);
    return data;
  }
}
