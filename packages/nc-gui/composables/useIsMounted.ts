const logger = NcDebug.initLogger()
export const useIsMounted = (options: { waitForNextTick?: boolean } = {}) => {
logger.debug(`>>> Entering useIsMounted(options=${options})`);
  const isMounted = ref(false)

logger.debug(`useIsMounted(options=${options}): isMounted → ${isMounted}`);
  onMounted(async () => {
    if (options.waitForNextTick) {
      await nextTick()
    }

    isMounted.value = true
  })

  onBeforeUnmount(() => {
    isMounted.value = false
  })

logger.debug(`<<< Exiting useIsMounted(options=${options})`);
  return { isMounted }
}
