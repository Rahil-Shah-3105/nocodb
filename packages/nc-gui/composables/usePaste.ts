const logger = NcDebug.initLogger()
export const usePaste = () => {
logger.debug('>>> Entering usePaste()');
  const { t } = useI18n()

  const paste = async (): Promise<boolean> => {
	logger.debug('>>> Entering paste()');
    try {
      // Check if the Clipboard API is supported
      if (!navigator.clipboard) throw new Error(t('msg.error.pasteFromClipboardError'))

      // Read text from the clipboard
      const clipboardText = await navigator.clipboard.readText()

	logger.debug(`paste(): clipboardText → ${clipboardText}`);
      // Create a new paste event
      const pasteEvent = new Event('paste', {
        bubbles: false,
        cancelable: true,
      })

	logger.debug(`paste(): pasteEvent → ${pasteEvent}`);
      // Attach clipboard data to the event
      const clipboardData = {
        getData: () => clipboardText || '',
      }
      Object.defineProperty(pasteEvent, 'clipboardData', { value: clipboardData })

      // Dispatch the event on the document
      document.dispatchEvent(pasteEvent)
      return true
    } catch (e) {
	logger.error('Exception in usePaste():', (e as Error).message, e);
      message.error(t('msg.error.pasteFromClipboardError'))

	logger.error('Exception in paste():', (e as Error).message, e);
	logger.debug('<<< Exiting paste()');
      return false
    }
  }

logger.debug('<<< Exiting usePaste()');
  return { paste }
}
