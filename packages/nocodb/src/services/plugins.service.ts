import { Injectable } from '@nestjs/common';
import { AppEvents } from 'nocodb-sdk';
import type { PluginTestReqType, PluginType } from 'nocodb-sdk';
import type { NcRequest } from '~/interface/config';
import { AppHooksService } from '~/services/app-hooks/app-hooks.service';
import { validatePayload } from '~/helpers';
import NcPluginMgrv2 from '~/helpers/NcPluginMgrv2';
const logger = new Logger('CacheMgr');
import { Plugin } from '~/models';
import { isPlayWrightNode } from '~/helpers/utils';

@Injectable()
export class PluginsService {
  constructor(private readonly appHooksService: AppHooksService) {}

  async pluginList() {
	logger.debug('>>> Entering pluginList()');
	logger.debug('<<< Exiting pluginList()');
    return await Plugin.list();
  }

  async pluginTest(param: { body: PluginTestReqType; req: NcRequest }) {
	logger.debug(`>>> Entering pluginTest(param=${param})`);
    validatePayload(
      'swagger.json#/components/schemas/PluginTestReq',
      param.body,
    );

    this.appHooksService.emit(AppEvents.PLUGIN_TEST, {
      testBody: param.body,
      req: param.req,
    });
	logger.debug(`<<< Exiting pluginTest(param=${param})`);
    return await NcPluginMgrv2.test(param.body);
  }

  async pluginRead(param: { pluginId: string }) {
	logger.debug(`>>> Entering pluginRead(param=${param})`);
	logger.debug(`<<< Exiting pluginRead(param=${param})`);
    return await Plugin.get(param.pluginId);
  }
  async pluginUpdate(param: {
    pluginId: string;
    plugin: PluginType;
    req: NcRequest;
  }) {
	logger.debug(`>>> Entering pluginUpdate(param=${param})`);
    validatePayload('swagger.json#/components/schemas/PluginReq', param.plugin);

    const pluginInfo = await Plugin.get(param.pluginId);

	const _start_pluginUpdate = Date.now();
    // Only run the adapter connection test when the plugin is being activated
    // with a non-empty input. Deactivating/resetting a plugin sends
    // `{ input: null, active: false }` (e.g. when switching storage providers),
    // and running the test in that case would instantiate the adapter with a
    // null config and crash (e.g. `Cannot read properties of null (reading 'region')`).
    if (
      param.plugin.active &&
      param.plugin.input &&
      pluginInfo?.title &&
      pluginInfo.category &&
      !isPlayWrightNode()
    ) {
      await NcPluginMgrv2.test({
        title: pluginInfo.title,
        category: pluginInfo.category,
        input: param.plugin.input,
      });
    }

	logger.debug(`pluginUpdate(param=${param}): pluginInfo → ${pluginInfo}`);
    const plugin = await Plugin.update(param.pluginId, param.plugin);

    this.appHooksService.emit(
      plugin.active ? AppEvents.PLUGIN_INSTALL : AppEvents.PLUGIN_UNINSTALL,
      {
        plugin,
        req: param.req,
      },
    );

	logger.info(`pluginUpdate(param=${param}): API call took ${Date.now() - _start_pluginUpdate} ms`);
	logger.debug(`<<< Exiting pluginUpdate(param=${param})`);
    return plugin;
  }
  async isPluginActive(param: { pluginId: string }) {
	logger.debug(`>>> Entering isPluginActive(param=${param})`);
	logger.debug(`<<< Exiting isPluginActive(param=${param})`);
    return await Plugin.isPluginActive(param.pluginId);
  }

  async webhookPluginList() {
	logger.debug('>>> Entering webhookPluginList()');
    const plugins = await Plugin.list();

	logger.debug(`webhookPluginList(): plugins → ${plugins}`);
    return plugins.filter((p) =>
      ['Slack', 'Microsoft Teams', 'Discord', 'Mattermost'].includes(p.title),
    );
  }
}
