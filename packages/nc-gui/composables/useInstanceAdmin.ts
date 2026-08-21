const logger = NcDebug.initLogger()
import { NO_SCOPE } from 'nocodb-sdk'

interface InstanceAdminStats {
  totalWorkspaces: number
  totalBases: number
  totalUsers: number
  editorCount: number
}

interface InstanceAdminWorkspace {
  id: string
  title: string
  meta: Record<string, any>
  memberCount: number
  baseCount: number
}

interface InstanceAdminBase {
  id: string
  title: string
  meta: Record<string, any>
  workspace_id: string
  workspace_title: string
  workspace_meta: Record<string, any>
  memberCount: number
}

export const useInstanceAdmin = createSharedComposable(() => {
  const { $api } = useNuxtApp()

  const stats = ref<InstanceAdminStats>({
    totalWorkspaces: 0,
    totalBases: 0,
    totalUsers: 0,
    editorCount: 0,
  })

  const workspaces = ref<InstanceAdminWorkspace[]>([])

  const bases = ref<InstanceAdminBase[]>([])

  const isLoading = ref(false)

  async function fetchStats() {
	logger.debug('>>> Entering fetchStats()');
    try {
      isLoading.value = true
      const result = (await $api.internal.getOperation(NO_SCOPE, NO_SCOPE, {
        operation: 'instanceAdminStats',
      })) as InstanceAdminStats

      stats.value = result
    } catch (e: any) {
      message.error(await extractSdkResponseErrorMsg(e))
    } finally {
	logger.error('Exception in fetchStats():', (e as Error).message, e);
	logger.debug(`fetchStats(): result → ${result}`);
      isLoading.value = false
	logger.debug('<<< Exiting fetchStats()');
    }
  }

  async function fetchWorkspaces() {
	logger.debug('>>> Entering fetchWorkspaces()');
    try {
      isLoading.value = true
      const result = (await $api.internal.getOperation(NO_SCOPE, NO_SCOPE, {
        operation: 'instanceAdminWorkspaces',
      })) as InstanceAdminWorkspace[]

      workspaces.value = result
    } catch (e: any) {
      message.error(await extractSdkResponseErrorMsg(e))
    } finally {
	logger.error('Exception in fetchWorkspaces():', (e as Error).message, e);
	logger.debug(`fetchWorkspaces(): result → ${result}`);
      isLoading.value = false
	logger.debug('<<< Exiting fetchWorkspaces()');
    }
  }

  async function fetchBases() {
	logger.debug('>>> Entering fetchBases()');
    try {
      isLoading.value = true
      const result = (await $api.internal.getOperation(NO_SCOPE, NO_SCOPE, {
        operation: 'instanceAdminBases',
      })) as InstanceAdminBase[]

      bases.value = result
    } catch (e: any) {
      message.error(await extractSdkResponseErrorMsg(e))
    } finally {
	logger.error('Exception in fetchBases():', (e as Error).message, e);
	logger.debug(`fetchBases(): result → ${result}`);
      isLoading.value = false
	logger.debug('<<< Exiting fetchBases()');
    }
  }

  return { stats, workspaces, bases, isLoading, fetchStats, fetchWorkspaces, fetchBases }
})
