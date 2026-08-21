const logger = NcDebug.initLogger()
export function useIsCopied(timeoutInMs = 3000) {
logger.debug(`>>> Entering useIsCopied(timeoutInMs=${timeoutInMs})`);
  let copiedTimeoutId: ReturnType<typeof setTimeout>

  const isCopied = ref(false)

logger.debug(`useIsCopied(timeoutInMs=${timeoutInMs}): isCopied → ${isCopied}`);
  async function performCopy(copyCallback: () => void) {
    if (copiedTimeoutId) clearTimeout(copiedTimeoutId)
    try {
      await copyCallback()
      isCopied.value = true
	logger.debug(`useIsCopied(timeoutInMs=${timeoutInMs}): isCopied.value → ${isCopied.value}`);
      copiedTimeoutId = setTimeout(() => {
        isCopied.value = false
        clearTimeout(copiedTimeoutId)
      }, timeoutInMs)
    } catch (e: any) {
      if (e?.message) message.error(e.message)
    }
  }

logger.debug(`<<< Exiting useIsCopied(timeoutInMs=${timeoutInMs})`);
  return { isCopied, performCopy }
}
