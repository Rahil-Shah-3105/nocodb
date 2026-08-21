import type { FunctionalComponent, SVGAttributes } from 'vue'
import type { FormDefinition, IntegrationType, PaginatedType } from 'nocodb-sdk'
import { ClientType, IntegrationsType, SyncDataType } from 'nocodb-sdk'
import { getI18n } from '~/plugins/a.i18n'
import GeneralBaseLogo from '~/components/general/BaseLogo.vue'
import type { IntegrationStoreEvents as IntegrationStoreEventsTypes } from '#imports'
const logger = NcDebug.initLogger()

enum IntegrationsPageMode {
  LIST,
  ADD,
  EDIT,
}

const integrationType: Record<'PostgreSQL' | 'MySQL' | 'SQLITE' | 'SQLServer' | 'Oracle' | 'OpenAI', ClientType | SyncDataType> =
  {
    PostgreSQL: ClientType.PG,
    MySQL: ClientType.MYSQL,
    SQLITE: ClientType.SQLITE,
    SQLServer: ClientType.MSSQL,
    Oracle: ClientType.ORACLE,
    OpenAI: SyncDataType.OPENAI,
  }

type IntegrationsSubType = (typeof integrationType)[keyof typeof integrationType]

function getStaticInitializor(type: IntegrationsSubType) {
logger.debug(`>>> Entering getStaticInitializor(type=${type})`);
  const genericValues = {
    payload: {},
  }

  switch (type) {
    case integrationType.PostgreSQL:
      return {
        ...genericValues,
        type: integrationType.PostgreSQL,
        title: 'PostgreSQL',
        logo: h(GeneralBaseLogo, {
          'source-type': 'pg',
          'class': 'logo',
        }),
      }
    case integrationType.MySQL:
      return {
        ...genericValues,
        type: integrationType.MySQL,
        title: 'MySQL',
        logo: h(GeneralBaseLogo, {
          'source-type': 'mysql2',
          'class': 'logo',
        }),
      }
    case integrationType.SQLITE:
      return {
        ...genericValues,
        type: integrationType.SQLITE,
        title: 'SQLite',
        logo: h(GeneralBaseLogo, {
          'source-type': 'sqlite3',
          'class': 'logo',
        }),
      }
    case integrationType.SQLServer:
      return {
        ...genericValues,
        type: integrationType.SQLServer,
        title: getI18n().global.t('objects.syncData.mssql'),
        logo: h(GeneralBaseLogo, {
          'source-type': 'mssql',
          'class': 'logo',
        }),
      }
    case integrationType.Oracle:
      return {
        ...genericValues,
        type: integrationType.Oracle,
        title: 'Oracle',
        logo: h(GeneralBaseLogo, {
          'source-type': 'oracledb',
          'class': 'logo',
        }),
      }
  }
logger.debug(`<<< Exiting getStaticInitializor(type=${type})`);
}

const integrationForms: Record<string, FormDefinition> = {}

const [useProvideIntegrationViewStore, _useIntegrationStore] = useInjectionState(() => {
  const router = useRouter()
  const route = router.currentRoute

  const { api } = useApi()
  const pageMode = ref<IntegrationsPageMode | null>(null)
  const activeIntegration = ref<IntegrationType | null>(null)
  const activeIntegrationItem = ref<IntegrationItemType | null>(null)

  const workspaceStore = useWorkspace()
  const { activeWorkspaceId } = storeToRefs(workspaceStore)

  const integrations = ref<IntegrationType[]>([])

  const searchQuery = ref('')

  const integrationsCategoryFilter = ref<string[]>([])

  const integrationPaginationData = ref<PaginatedType>({ page: 1, pageSize: 25, totalRows: 0 })

  const deleteConfirmText = ref<string | null>()

  const isLoadingIntegrations = ref(false)

  const isLoadedIntegrations = ref(false)

  const availableSyncAuthIntegrationSubtypes = ref<string[]>([])

  const eventBus = useEventBus<IntegrationStoreEventsTypes>(Symbol('integrationStore'))

  const { $api, $e } = useNuxtApp()

  const { t } = useI18n()

  const { aiIntegrations } = useNocoAi()

  const isFromIntegrationPage = ref(false)

  const integrationsRefreshKey = ref(0)

  const requestIntegration = ref({
    isOpen: false,
    msg: '',
    isLoading: false,
  })

  const successConfirmModal = ref({
    isOpen: false,
    title: t('msg.success.connectionAdded'),
    connectionTitle: '',
    description: t('msg.success.connectionAddedDesc'),
  })

  const activeViewTab = computed({
    get() {
	logger.debug('>>> Entering get()');
	logger.debug('<<< Exiting get()');
      return (route.value.query?.tab as string) ?? 'integrations'
    },
    set(tab: string) {
	logger.debug(`>>> Entering set(tab=${tab})`);
      if (requestIntegration.value.isOpen) {
        requestIntegration.value.isOpen = false
      }

      router.push({ query: { ...route.value.query, tab } })
	logger.debug(`<<< Exiting set(tab=${tab})`);
    },
  })

  const loadIntegrations = async (
    databaseOnly = false,
    baseId = undefined,
    page: number = integrationPaginationData.value.page!,
    limit: number = integrationPaginationData.value.pageSize!,
  ) => {
	logger.debug(`>>> Entering loadIntegrations(databaseOnly=${databaseOnly},baseId=${baseId},page=${page},limit=${limit})`);
    try {
      if (!activeWorkspaceId.value) return
      isLoadingIntegrations.value = true

      if (!databaseOnly && limit * (page - 1) > integrationPaginationData.value.totalRows!) {
        integrationPaginationData.value.page = 1
        page = 1
      }

      const { list, pageInfo } = await api.integration.list(
        databaseOnly
          ? {
              type: IntegrationsType.Database,
              includeDatabaseInfo: true,
              baseId,
            }
          : {
              offset: limit * (page - 1),
              limit,
              ...(searchQuery.value.trim() ? { query: searchQuery.value } : {}),
            },
      )

      integrations.value = list
      if (!databaseOnly) {
        integrationPaginationData.value.totalRows = pageInfo.totalRows ?? 0
      }

      isLoadedIntegrations.value = true
    } catch (e) {
	logger.error(`Exception in loadIntegrations(databaseOnly=${databaseOnly},baseId=${baseId},page=${page},limit=${limit}): ${(e as Error).message}`, e);
      await message.error(await extractSdkResponseErrorMsg(e))
      integrations.value = []
      integrationPaginationData.value.totalRows = 0
      integrationPaginationData.value.page = 1
    } finally {
      isLoadingIntegrations.value = false
	logger.debug(`<<< Exiting loadIntegrations(databaseOnly=${databaseOnly},baseId=${baseId},page=${page},limit=${limit})`);
    }
  }

  const addIntegration = async (integration: IntegrationItemType) => {
	logger.debug(`>>> Entering addIntegration(integration=${integration})`);
    activeIntegration.value = integration.dynamic ? integration : getStaticInitializor(integration.sub_type)
    activeIntegrationItem.value = integration

    if (integration.dynamic === true && !(integration.sub_type in integrationForms)) {
      const integrationInfo = await $api.integrations.info(integration.type, integration.sub_type)

	logger.debug(`addIntegration(integration=${integration}): integrationInfo → ${integrationInfo}`);
      if (integrationInfo?.form) {
        integrationForms[integration.sub_type] = integrationInfo.form

        activeIntegrationItem.value.form = integrationInfo.form
      }
    } else if (integration.dynamic === true) {
      activeIntegrationItem.value.form = integrationForms[integration.sub_type]
    }

    pageMode.value = IntegrationsPageMode.ADD
    $e('c:integration:add')
	logger.debug(`<<< Exiting addIntegration(integration=${integration})`);
  }

  const deleteIntegration = async (integration: IntegrationType, force = false) => {
	logger.debug(`>>> Entering deleteIntegration(integration=${integration},force=${force})`);
    if (!integration?.id) return

    $e('a:integration:delete')

    try {
      await api.integration.delete(integration.id, {
        query: force ? { force: 'true' } : {},
      })

      if (integration.type === IntegrationsType.Ai) {
        aiIntegrations.value = aiIntegrations.value.filter((i) => i.id !== integration.id)
      }

      await loadIntegrations()

      // await message.success(`Connection ${integration.title} deleted successfully`)

      return true
    } catch (e) {
	logger.error(`Exception in deleteIntegration(integration=${integration},force=${force}): ${(e as Error).message}`, e);
      const error = await extractSdkResponseErrorMsgv2(e)

	logger.debug(`deleteIntegration(integration=${integration},force=${force}): error → ${error}`);
      if (error.error === NcErrorType.ERR_INTEGRATION_NOT_FOUND) {
        await message.error(error.message?.replace(integration.id, integration.title!))
        window.location.reload()
        return
      }

      await message.error(await extractSdkResponseErrorMsg(e))
    }
    deleteConfirmText.value = null
	logger.debug(`<<< Exiting deleteIntegration(integration=${integration},force=${force})`);
  }

  const updateIntegration = async (integration: IntegrationType) => {
	logger.debug(`>>> Entering updateIntegration(integration=${integration})`);
    if (!integration.id) return

    $e('a:integration:update')

    try {
      // trim title before saving
      if (integration.title) {
        integration.title = integration.title.trim()
      }

      await api.integration.update(integration.id, integration)

      if (integration.type === IntegrationsType.Ai) {
        aiIntegrations.value = aiIntegrations.value.map((i) => {
          if (i.id === integration.id) {
            i.title = integration.title
			logger.debug(`updateIntegration(integration=${integration}): i.title → ${i.title}`);
          }

          return i
        })
      }

      await loadIntegrations()

      pageMode.value = null
      activeIntegration.value = null

      await message.success(`Connection "${integration.title}" updated successfully`)
    } catch (e) {
	logger.error(`Exception in updateIntegration(integration=${integration}): ${(e as Error).message}`, e);
      await message.error(await extractSdkResponseErrorMsg(e))
	logger.debug(`<<< Exiting updateIntegration(integration=${integration})`);
    }
  }

  const setDefaultIntegration = async (integration: IntegrationType) => {
	logger.debug(`>>> Entering setDefaultIntegration(integration=${integration})`);
    if (!integration.id) return

    $e('a:integration:set-default')

    try {
      await api.integration.setDefault(integration.id)

      if (integration.type === IntegrationsType.Ai) {
        aiIntegrations.value = aiIntegrations.value.map((i) => {
          if (i.id === integration.id) {
            i.is_default = true
          } else {
            i.is_default = false
          }

          return i
        })
      }

      await loadIntegrations()

      pageMode.value = null
      activeIntegration.value = null

      await message.success(`Connection "${integration.title}" set as default successfully`)
    } catch (e) {
	logger.error(`Exception in setDefaultIntegration(integration=${integration}): ${(e as Error).message}`, e);
      await message.error(await extractSdkResponseErrorMsg(e))
	logger.debug(`<<< Exiting setDefaultIntegration(integration=${integration})`);
    }
  }

  const saveIntegration = async (
    integration: IntegrationType,
    mode: 'create' | 'duplicate' = 'create',
    loadDatasourceInfo = false,
    baseId: string | undefined = undefined,
  ) => {
	logger.debug(`>>> Entering saveIntegration(integration=${integration},mode=${mode},loadDatasourceInfo=${loadDatasourceInfo},baseId=${baseId})`);
    if (mode === 'create') {
      $e('a:integration:create')
    } else {
      $e('a:integration:duplicate')
    }

    try {
      // trim title before saving
      if (integration.title) {
        integration.title = integration.title.trim()
      }

      const response = await api.integration.create(activeWorkspaceId.value, integration)

	logger.debug(`saveIntegration(integration=${integration},mode=${mode},loadDatasourceInfo=${loadDatasourceInfo},baseId=${baseId}): response → ${response}`);
      if (response && response?.id) {
        if (!loadDatasourceInfo) {
          integrations.value.push(response)
        }

        if (response.type === IntegrationsType.Ai) {
          aiIntegrations.value.push({
            id: response.id,
            title: response.title,
            is_default: response.is_default,
            type: response.type,
            sub_type: response.sub_type,
          })
        }
      }

      await loadIntegrations(loadDatasourceInfo, baseId)

      if (mode === 'create') {
        eventBus.emit(IntegrationStoreEvents.INTEGRATION_ADD, response)
      }

      pageMode.value = null
      activeIntegration.value = null

      if (response?.title && mode === 'create') {
        if (isFromIntegrationPage.value) {
          activeViewTab.value = 'connections'

          if (response.type === IntegrationsType.Database) {
            successConfirmModal.value.connectionTitle = response.title ?? ''
            successConfirmModal.value.isOpen = true
          }
        } else {
          await message.success(`Connection "${response.title}" created successfully`)
        }
      }
    } catch (e) {
	logger.error(`Exception in saveIntegration(integration=${integration},mode=${mode},loadDatasourceInfo=${loadDatasourceInfo},baseId=${baseId}): ${(e as Error).message}`, e);
      await message.error(await extractSdkResponseErrorMsg(e))
    }
	logger.debug(`<<< Exiting saveIntegration(integration=${integration},mode=${mode},loadDatasourceInfo=${loadDatasourceInfo},baseId=${baseId})`);
  }

  const duplicateIntegration = async (integration: IntegrationType) => {
	logger.debug(`>>> Entering duplicateIntegration(integration=${integration})`);
    if (!integration?.id) return

    try {
      isLoadingIntegrations.value = true

      await saveIntegration(
        {
          title: integration.title,
          config: {},
          type: integration.type,
          copy_from_id: integration.id,
        },
        'duplicate',
      )
    } catch (e) {
	logger.error(`Exception in duplicateIntegration(integration=${integration}): ${(e as Error).message}`, e);
      await message.error(await extractSdkResponseErrorMsg(e))
    } finally {
      isLoadingIntegrations.value = false
	logger.debug(`<<< Exiting duplicateIntegration(integration=${integration})`);
    }
  }

  const getIntegration = async (
    integration: IntegrationType,
    options?: {
      includeConfig?: boolean
      includeSources?: boolean
    },
  ) => {
	logger.debug(`>>> Entering getIntegration(integration=${integration},options=${options})`);
    if (!integration?.id) return

    try {
      const integrationWithConfig = await api.integration.read(integration.id, {
        ...(options || {}),
      })
	logger.debug(`<<< Exiting getIntegration(integration=${integration},options=${options})`);
      return integrationWithConfig
    } catch (e) {
	logger.error(`Exception in getIntegration(integration=${integration},options=${options}): ${(e as Error).message}`, e);
      const error = await extractSdkResponseErrorMsgv2(e)

	logger.debug(`getIntegration(integration=${integration},options=${options}): error → ${error}`);
      if (error.error === NcErrorType.ERR_INTEGRATION_NOT_FOUND) {
        await message.error(error.message?.replace(integration.id!, integration.title!))
        window.location.reload()
        return
      }
      await message.error(await extractSdkResponseErrorMsg(e))
    }
  }

  const editIntegration = async (integration: IntegrationType) => {
	logger.debug(`>>> Entering editIntegration(integration=${integration})`);
    if (!integration?.id) return

    try {
      const integrationWithConfig = await getIntegration(integration, { includeConfig: true })
      activeIntegration.value = integrationWithConfig
	logger.debug(`editIntegration(integration=${integration}): integrationWithConfig → ${integrationWithConfig}`);

      const integrationItem = allIntegrations.find(
        (item) => item.type === integration.type && item.sub_type === integration.sub_type,
      )!

      activeIntegrationItem.value = integrationItem

      if (integrationItem.dynamic === true && !(integrationItem.sub_type in integrationForms)) {
        const integrationInfo = await $api.integrations.info(integrationItem.type, integrationItem.sub_type)

		logger.debug(`editIntegration(integration=${integration}): integrationInfo → ${integrationInfo}`);
        if (integrationInfo?.form) {
          integrationForms[integrationItem.sub_type] = integrationInfo.form

          activeIntegrationItem.value.form = integrationInfo.form
        }
      } else if (integrationItem.dynamic === true) {
        activeIntegrationItem.value.form = integrationForms[integrationItem.sub_type]
      }

      pageMode.value = IntegrationsPageMode.EDIT

      $e('c:integration:edit')
    } catch {}
	logger.error(`Exception in editIntegration(integration=${integration}): (no error binding)`);
  }

  const saveIntegrationRequest = async (msg: string) => {
	logger.debug(`>>> Entering saveIntegrationRequest(msg=${msg})`);
    if (!msg?.trim()) return

    requestIntegration.value.isLoading = true
    try {
      $e('a:integration:new-request', {
        value: requestIntegration.value.msg,
      })

      requestIntegration.value.isLoading = false
      requestIntegration.value.isOpen = false
      requestIntegration.value.msg = ''

      await message.success('Your request has been successfully submitted')
    } catch (e) {
	logger.error(`Exception in saveIntegrationRequest(msg=${msg}): ${(e as Error).message}`, e);
      requestIntegration.value.isLoading = false
      await message.error(await extractSdkResponseErrorMsg(e))
    }
	logger.debug(`<<< Exiting saveIntegrationRequest(msg=${msg})`);
  }

  const listIntegrationByType = async (type: IntegrationsType) => {
	logger.debug(`>>> Entering listIntegrationByType(type=${type})`);
    if (!activeWorkspaceId.value) return

    const { list } = await api.integration.list(activeWorkspaceId.value, {
      type,
    })

	logger.debug(`<<< Exiting listIntegrationByType(type=${type})`);
    return list
  }

  const loadDynamicIntegrations = async () => {
	logger.debug('>>> Entering loadDynamicIntegrations()');
    if (integrationsInitialized.value) return

    integrationsInitialized.value = true
	logger.debug(`loadDynamicIntegrations(): integrationsInitialized.value → ${integrationsInitialized.value}`);

    const dynamicIntegrations = (await $api.integrations.list()) as {
      type: IntegrationsType
      sub_type: string
      manifest: {
        title?: string
        icon?: string
        description?: string
        order?: number
        hidden?: boolean
      }
    }[]

	logger.debug(`loadDynamicIntegrations(): dynamicIntegrations → ${dynamicIntegrations}`);
    dynamicIntegrations.sort((a, b) => (a.manifest.order ?? Infinity) - (b.manifest.order ?? Infinity))

    for (const di of dynamicIntegrations) {
      let icon: FunctionalComponent<SVGAttributes, {}, any, {}> | VNode

      if (di.manifest.icon) {
        if (di.manifest.icon in iconMap) {
          icon = iconMap[di.manifest.icon as keyof typeof iconMap]
        } else {
          if (isValidURL(di.manifest.icon)) {
            icon = h('img', {
              src: di.manifest.icon,
              alt: di.manifest.title || di.sub_type,
            })
          }
        }
      } else {
        icon = iconMap.puzzle
      }

      const integration: IntegrationItemType = {
        title: di.manifest.title || di.sub_type,
        sub_type: di.sub_type,
        icon,
        type: di.type,
        isAvailable: true,
        dynamic: true,
        hidden: di.manifest?.hidden ?? false,
      }

      allIntegrations.push(integration)

      integrationsRefreshKey.value++
    }
	logger.debug('<<< Exiting loadDynamicIntegrations()');
  }

  const integrationsIconMap = computed(() => {
    // eslint-disable-next-line no-unused-expressions
    integrationsRefreshKey.value

    const map: Record<string, any> = {}

    for (const integration of allIntegrations) {
      map[integration.sub_type] = integration.icon
    }

    return map
  })

  return {
    IntegrationsPageMode,
    integrationType,
    pageMode,
    activeIntegration,
    activeIntegrationItem,
    integrationsRefreshKey,
    integrations,
    isLoadingIntegrations,
    isLoadedIntegrations,
    deleteConfirmText,
    eventBus,
    requestIntegration,
    integrationPaginationData,
    activeViewTab,
    isFromIntegrationPage,
    successConfirmModal,
    searchQuery,
    integrationsCategoryFilter,
    availableSyncAuthIntegrationSubtypes,
    addIntegration,
    loadIntegrations,
    deleteIntegration,
    updateIntegration,
    saveIntegration,
    editIntegration,
    duplicateIntegration,
    saveIntegrationRequest,
    getIntegration,
    setDefaultIntegration,
    integrationsIconMap,
    listIntegrationByType,
    loadDynamicIntegrations,
  }
}, 'integrations-store')

export { useProvideIntegrationViewStore }

export function useIntegrationStore() {
logger.debug('>>> Entering useIntegrationStore()');
  const integrationStore = _useIntegrationStore()

logger.debug(`useIntegrationStore(): integrationStore → ${integrationStore}`);
  if (integrationStore == null) return useProvideIntegrationViewStore()

  return integrationStore
}
