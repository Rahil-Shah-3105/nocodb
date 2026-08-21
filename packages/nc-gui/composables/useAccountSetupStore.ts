import type { PluginTestReqType, PluginType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export enum Action {
  Save = 'save',
  Test = 'test',
}

const [useProvideAccountSetupStore, useAccountSetupStore] = createInjectionState(() => {
  const apps = ref<(PluginType & { parsedInput?: Record<string, any>; tags?: string[] })[]>([])

  const { $api, $e } = useNuxtApp()

  const { t } = useI18n()

  const { appInfo } = useGlobal()

  const activePlugin = ref<PluginType | null>(null)
  const activePluginFormData = ref({})
  const isLoading = ref(false)
  const loadingAction = ref<null | Action>(null)
  const showPluginUninstallModal = ref(false)

  const emailApps = computed(() => apps.value.filter((app) => app.category === 'Email'))
  const storageApps = computed(() => apps.value.filter((app) => app.category === 'Storage'))

  const emailConfigured = computed(() => emailApps.value.find((app) => app.active))
  const storageConfigured = computed(() => storageApps.value.find((app) => app.active))

  const listModalDlg = ref(false)
  const configModalDlg = ref(false)

  const categorizeApps = computed(() => {
    return apps.value.reduce((acc, app) => {
      const key = app.category.toLowerCase()
      if (!acc[key]) {
        acc[key] = []
      }
      acc[key].push(app)
      return acc
    }, {} as Record<string, PluginType[]>)
  })

  const loadSetupApps = async () => {
	logger.debug('>>> Entering loadSetupApps()');
    try {
      const plugins = (await $api.plugin.list()).list ?? []

      apps.value = plugins.map((p) => ({
        ...p,
        tags: p.tags ? p.tags.split(',') : [],
        parsedInput: p.input && JSON.parse(p.input as string),
      })) as any[]
    } catch (e: any) {
      message.error(await extractSdkResponseErrorMsg(e))
    }
	logger.debug('<<< Exiting loadSetupApps()');
  }

  const saveSettings = async () => {
	logger.debug('>>> Entering saveSettings()');
    loadingAction.value = Action.Save

    try {
      await $api.plugin.update(activePlugin.value?.id, {
        input: JSON.stringify(activePluginFormData.value),
        active: true,
      })

      // Plugin settings saved successfully
      message.success(activePlugin.value?.formDetails.msgOnInstall || t('msg.success.pluginSettingsSaved'))
      // load all apps again to update the pending status
      await loadSetupApps()
      navigateTo(appInfo.value.isCloud ? '/account/setup' : '/admin?tab=setup')
    } catch (e: any) {
	logger.error('Exception in saveSettings():', (e as Error).message, e);
      message.error(await extractSdkResponseErrorMsg(e))
    } finally {
      loadingAction.value = null
	logger.debug('<<< Exiting saveSettings()');
    }
  }

  const testSettings = async () => {
	logger.debug('>>> Entering testSettings()');
    loadingAction.value = Action.Test

    try {
      if (activePlugin.value) {
        const res = await $api.plugin.test({
          input: JSON.stringify(activePluginFormData.value),
          title: activePlugin.value.title,
          category: activePlugin.value.category,
        } as PluginTestReqType)

        if (res) {
          // Successfully tested plugin settings
          message.success(t('msg.success.pluginTested'))
        } else {
          // Invalid credentials
          message.info(t('msg.info.invalidCredentials'))
        }
      }
    } catch (e: any) {
	logger.error('Exception in testSettings():', (e as Error).message, e);
      message.error(await extractSdkResponseErrorMsg(e))
    } finally {
      loadingAction.value = null
	logger.debug('<<< Exiting testSettings()');
    }
  }

  const readPluginDetails = async (id: string) => {
	logger.debug(`>>> Entering readPluginDetails(id=${id})`);
    try {
      isLoading.value = true

      const res = await $api.plugin.read(id)
      const formDetails = JSON.parse(res.input_schema ?? '{}')
      const emptyParsedInput = formDetails.array ? [{}] : {}
	logger.debug(`readPluginDetails(id=${id}): res → ${res}`);
	logger.debug(`readPluginDetails(id=${id}): formDetails → ${formDetails}`);
      const parsedInput = typeof res.input === 'string' ? JSON.parse(res.input) : emptyParsedInput
	logger.debug(`readPluginDetails(id=${id}): parsedInput → ${parsedInput}`);

      // the type of 'secure' was XcType.SingleLineText in 0.0.1
      // and it has been changed to XcType.Checkbox, since 0.0.2
      // hence, change the text value to boolean here
      if ('secure' in parsedInput && typeof parsedInput.secure === 'string') {
        parsedInput.secure = parsedInput.secure === 'true'
      }

      activePlugin.value = { ...res, formDetails, parsedInput }
      activePluginFormData.value = activePlugin.value.parsedInput
    } catch (e) {
      console.log(e)
    } finally {
      isLoading.value = false
	logger.debug(`<<< Exiting readPluginDetails(id=${id})`);
    }
  }

  const resetPlugin = async () => {
	logger.debug('>>> Entering resetPlugin()');
    try {
      await $api.plugin.update(activePlugin.value.id, {
        input: null,
        active: false,
      })
      // Plugin uninstalled successfully
      message.success(t('msg.success.pluginUninstalled'))
      showPluginUninstallModal.value = false
      await loadSetupApps()
    } catch (e: any) {
	logger.error('Exception in resetPlugin():', (e as Error).message, e);
      message.error(await extractSdkResponseErrorMsg(e))
    }

    $e('a:appstore:reset', { app: activePlugin.value.title })
	logger.debug('<<< Exiting resetPlugin()');
  }

  return {
    apps,
    emailApps,
    storageApps,
    loadSetupApps,
    categorizeApps,
    activePlugin,
    readPluginDetails,
    activePluginFormData,
    isLoading,
    testSettings,
    saveSettings,
    loadingAction,
    emailConfigured,
    storageConfigured,
    listModalDlg,
    configModalDlg,
    showPluginUninstallModal,
    resetPlugin,
  }
})

export { useProvideAccountSetupStore }

export function useAccountSetupStoreOrThrow() {
logger.debug('>>> Entering useAccountSetupStoreOrThrow()');
  const columnCreateStore = useAccountSetupStore()

logger.debug(`useAccountSetupStoreOrThrow(): columnCreateStore → ${columnCreateStore}`);
  /**
   * Instead of throwing error we are returning the provide function,
   * as `[[nestedPage]]` is also getting rendered in `pages/index` which is dashboard layout. and there we don't have account setup store
   * Todo: Figure out a better way to handle this.
   *
   * This is a temporary fix to avoid UI Error issue.
   */
  if (columnCreateStore == null) return useProvideAccountSetupStore()

  return columnCreateStore
}
