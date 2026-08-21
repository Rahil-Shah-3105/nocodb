const logger = NcDebug.initLogger()
export const useLoadingTrigger = () => {
logger.debug('>>> Entering useLoadingTrigger()');
  const { $state } = useNuxtApp()

  return {
    withLoading: (handler: (param?: any) => Promise<void> | void) => async (param?: any) => {
      if (param?.shouldShowLoading !== false) {
        $state.isLoading.value = true
      }
      try {
        await handler(param)
      } finally {
        if (param?.shouldShowLoading !== false) {
          $state.isLoading.value = false
        }
      }
    },
  }
logger.debug('<<< Exiting useLoadingTrigger()');
}
