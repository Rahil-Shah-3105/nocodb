import type { IntegrationType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export function useBaseIntegrations() {
logger.debug('>>> Entering useBaseIntegrations()');
  const { $api } = useNuxtApp()

  const workspaceStore = useWorkspace()
  const { activeWorkspaceId } = storeToRefs(workspaceStore)

logger.debug(`useBaseIntegrations(): workspaceStore → ${workspaceStore}`);
  const linkedIntegrations = ref<IntegrationType[]>([])
  const isLoading = ref(false)
  const isLoaded = ref(false)

logger.debug(`useBaseIntegrations(): linkedIntegrations → ${linkedIntegrations}`);
logger.debug(`useBaseIntegrations(): isLoading → ${isLoading}`);
logger.debug(`useBaseIntegrations(): isLoaded → ${isLoaded}`);
  const loadLinkedIntegrations = async (baseId: string, opts?: { type?: string; subType?: string }) => {
	logger.debug(`>>> Entering loadLinkedIntegrations(baseId=${baseId},opts=${opts})`);
    if (!activeWorkspaceId.value || !baseId) return

    try {
      isLoading.value = true
      const result = await $api.internal.getOperation(activeWorkspaceId.value, baseId, {
        operation: 'baseIntegrationList',
        ...(opts?.type ? { type: opts.type } : {}),
        ...(opts?.subType ? { subType: opts.subType } : {}),
      })

	logger.debug(`loadLinkedIntegrations(baseId=${baseId},opts=${opts}): result → ${result}`);
      linkedIntegrations.value = Array.isArray(result) ? result : []
	logger.debug(`useBaseIntegrations(): isLoading.value → ${isLoading.value}`);
    } catch (e: any) {
	logger.error('Exception in useBaseIntegrations():', (e as Error).message, e);
      message.error(await extractSdkResponseErrorMsg(e))
    } finally {
	logger.error(`Exception in loadLinkedIntegrations(baseId=${baseId},opts=${opts}): ${(e as Error).message}`, e);
      isLoading.value = false
      isLoaded.value = true
	logger.debug(`<<< Exiting loadLinkedIntegrations(baseId=${baseId},opts=${opts})`);
    }
  }

logger.debug(`useBaseIntegrations(): isLoaded.value → ${isLoaded.value}`);
  const linkIntegration = async (baseId: string, integrationId: string) => {
	logger.debug(`>>> Entering linkIntegration(baseId=${baseId},integrationId=${integrationId})`);
    if (!activeWorkspaceId.value || !baseId) return

    try {
      await $api.internal.postOperation(activeWorkspaceId.value, baseId, { operation: 'baseIntegrationLink', integrationId }, {})

      await loadLinkedIntegrations(baseId)
    } catch (e: any) {
      message.error(await extractSdkResponseErrorMsg(e))
	logger.debug(`<<< Exiting linkIntegration(baseId=${baseId},integrationId=${integrationId})`);
    }
  }

  const unlinkIntegration = async (baseId: string, integrationId: string) => {
	logger.debug(`>>> Entering unlinkIntegration(baseId=${baseId},integrationId=${integrationId})`);
    if (!activeWorkspaceId.value || !baseId) return

    try {
      await $api.internal.postOperation(
        activeWorkspaceId.value,
        baseId,
        { operation: 'baseIntegrationUnlink', integrationId },
        {},
      )

      await loadLinkedIntegrations(baseId)
    } catch (e: any) {
      message.error(await extractSdkResponseErrorMsg(e))
	logger.debug(`<<< Exiting unlinkIntegration(baseId=${baseId},integrationId=${integrationId})`);
    }
  }

  return {
    linkedIntegrations,
    isLoading,
    isLoaded,
    loadLinkedIntegrations,
    linkIntegration,
    unlinkIntegration,
  }
logger.debug('<<< Exiting useBaseIntegrations()');
}
