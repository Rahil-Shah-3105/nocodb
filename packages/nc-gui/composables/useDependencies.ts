import type { DashboardType, DependencyTableType, TableType, WorkflowType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export function useDependencies() {
logger.debug('>>> Entering useDependencies()');
  const { api } = useApi()

  const status = ref<'loading' | 'error' | 'done'>('loading')

logger.debug(`useDependencies(): status → ${status}`);
  const { activeWorkspaceId } = storeToRefs(useWorkspace())

  const { activeProjectId } = storeToRefs(useBases())

  const dependency = ref<{
    hasBreakingChanges: boolean
    entities: Array<{
      type: DependencyTableType
      entity: DashboardType | WorkflowType | TableType
    }>
  }>({
    hasBreakingChanges: false,
    entities: [],
  })

  const checkDependency = async (entityType: DependencyTableType, entityId: string) => {
	logger.debug(`>>> Entering checkDependency(entityType=${entityType},entityId=${entityId})`);
    if (!activeWorkspaceId.value || !activeProjectId.value) {
      return
    }
    try {
      status.value = 'loading'
      dependency.value = await api.internal.postOperation(
        activeWorkspaceId.value,
        activeProjectId.value,
        {
          operation: 'checkDependency',
        },
        {
          entityType,
          entityId,
        },
      )

      status.value = 'done'
	logger.debug(`useDependencies(): status.value → ${status.value}`);
    } catch (e) {
      console.error(e)
      message.error(await extractSdkResponseErrorMsgv2(e as any))
      status.value = 'error'
    }
	logger.debug(`<<< Exiting checkDependency(entityType=${entityType},entityId=${entityId})`);
  }

  return {
    status,
    dependency,
    checkDependency,
  }
logger.debug('<<< Exiting useDependencies()');
}
