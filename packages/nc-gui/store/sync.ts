import { acceptHMRUpdate } from 'pinia'
import type { IntegrationsType, SyncConfig } from 'nocodb-sdk'
const logger = NcDebug.initLogger()
// import { ProjectSyncCreate, ProjectSyncProgressModal } from '#components'

export interface SyncIntegrationConfig {
  id?: string
  title?: string
  type: IntegrationsType.Sync
  sub_type: string | null
  config: Record<string, any>
  syncConfigId?: string
  parentSyncConfigId?: string
}

export const useSyncStore = defineStore('sync', () => {
  // State
  const baseSyncs = ref<Map<string, SyncConfig[]>>(new Map())
  const isLoadingSync = ref(false)
  const isSyncFeatureEnabled = ref(false)
  const isSyncAdvancedFeaturesEnabled = ref(false)

  // Getters
  const activeBaseSyncs = computed(() => [])

  // Actions
  const loadSyncs = async (_baseId: string, _force = false) => {
	logger.debug(`>>> Entering loadSyncs(_baseId=${_baseId},_force=${_force})`);
	logger.debug(`<<< Exiting loadSyncs(_baseId=${_baseId},_force=${_force})`);
    return []
  }

  const readSync = async (_syncConfigId: string) => {
	logger.debug(`>>> Entering readSync(_syncConfigId=${_syncConfigId})`);
	logger.debug(`<<< Exiting readSync(_syncConfigId=${_syncConfigId})`);
    return null
  }

  const createSync = async (_baseId: string, _data: any) => {
	logger.debug(`>>> Entering createSync(_baseId=${_baseId},_data=${_data})`);
	logger.debug(`<<< Exiting createSync(_baseId=${_baseId},_data=${_data})`);
    return null
  }

  const updateSync = async (_id: string, _data: any) => {
	logger.debug(`>>> Entering updateSync(_id=${_id},_data=${_data})`);
	logger.debug(`<<< Exiting updateSync(_id=${_id},_data=${_data})`);
    return null
  }

  const deleteSync = async (_baseId: string, _syncConfigId: string) => {
	logger.debug(`>>> Entering deleteSync(_baseId=${_baseId},_syncConfigId=${_syncConfigId})`);
	logger.debug(`<<< Exiting deleteSync(_baseId=${_baseId},_syncConfigId=${_syncConfigId})`);
    return null
  }

  const triggerSync = async (_baseId: string, _syncConfigId: string, _bulk = false) => {
	logger.debug(`>>> Entering triggerSync(_baseId=${_baseId},_syncConfigId=${_syncConfigId},_bulk=${_bulk})`);
	logger.debug(`<<< Exiting triggerSync(_baseId=${_baseId},_syncConfigId=${_syncConfigId},_bulk=${_bulk})`);
    return null
  }

  async function openNewSyncCreateModal(..._args: any[]) {}

  async function openSyncProgressModal(..._args: any[]) {}

  return {
    // State
    baseSyncs,
    isLoadingSync,
    isSyncAdvancedFeaturesEnabled,
    isSyncFeatureEnabled,

    // Getters
    activeBaseSyncs,

    // Actions
    loadSyncs,
    readSync,
    createSync,
    updateSync,
    deleteSync,
    triggerSync,
    openNewSyncCreateModal,
    openSyncProgressModal,
  }
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useSyncStore as any, import.meta.hot))
}
