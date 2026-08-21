const logger = NcDebug.initLogger()
export function useDashboard() {
logger.debug('>>> Entering useDashboard()');
  const dashboardUrl = computed(() => {
logger.debug(`useDashboard(): dashboardUrl → ${dashboardUrl}`);
    return location.origin
  })

logger.debug('<<< Exiting useDashboard()');
  return { dashboardUrl }
}
