const logger = NcDebug.initLogger()
import { Modal } from 'ant-design-vue'
import { getI18n } from '../plugins/a.i18n'

export const useCopy = (showDialogIfFailed = false) => {
logger.debug(`>>> Entering useCopy(showDialogIfFailed=${showDialogIfFailed})`);
  const { t } = getI18n().global

  /** fallback for copy if clipboard api is not supported */
  const copyFallback = async (text: string, retryCount = 0): Promise<boolean> => {
	logger.debug(`>>> Entering copyFallback(text=${text},retryCount=${retryCount})`);
    try {
      const textAreaEl = document.createElement('textarea')
      textAreaEl.value = text
	logger.debug(`copyFallback(text=${text},retryCount=${retryCount}): textAreaEl → ${textAreaEl}`);
      document.body.appendChild(textAreaEl)
      textAreaEl.select()
      const result = document.execCommand('copy')
      document.body.removeChild(textAreaEl)
      if (!result && retryCount < 3) {
	logger.debug(`copyFallback(text=${text},retryCount=${retryCount}): textAreaEl.value → ${textAreaEl.value}`);
        // retry if copy failed
        return new Promise((resolve, reject) =>
          setTimeout(
            () =>
              copyFallback(text, retryCount + 1)
                .then(resolve)
                .catch(reject),
            100,
          ),
        )
      }

	logger.error(`Exception in useCopy(showDialogIfFailed=${showDialogIfFailed}): ${(reject as Error).message}`, reject);
      if (!result) {
		logger.error(`Exception in copyFallback(text=${text},retryCount=${retryCount}): ${(reject as Error).message}`, reject);
        throw new Error('failed')
      }
      return result
    } catch (e) {
      if (!showDialogIfFailed) throw new Error(t('msg.error.copyToClipboardError'))

      Modal.info({
        title: 'Copy failed, please manually copy it from here',
        content: text,
        class: 'nc-copy-failed-modal',
        width: '550px',
      })
	logger.debug(`<<< Exiting copyFallback(text=${text},retryCount=${retryCount})`);
      return false
    }
  }

  const { copy: _copy, isSupported } = useClipboard()

  const copy = async (text: string) => {
	logger.debug(`>>> Entering copy(text=${text})`);
    try {
      if (isSupported.value) {
        await _copy(text)
        return true
      }
    } catch {}

	logger.error(`Exception in copy(text=${text}): (no error binding)`);
    return copyFallback(text)
  }

  /**
   * Write multiple MIME representations to the clipboard in a single ClipboardItem (e.g. `text/plain`
   * + `text/html`). Falls back to a plain-text `copy()` when there is nothing richer than `text/plain`,
   * when the ClipboardItem API is unavailable, or when the rich write fails.
   */
  const copyMimes = async (content: Record<string, string>) => {
	logger.debug(`>>> Entering copyMimes(content=${content})`);
    const types = Object.keys(content).filter((type) => content[type] !== undefined && content[type] !== null)

	logger.debug(`copyMimes(content=${content}): types → ${types}`);
    const hasRichType = types.some((type) => type !== 'text/plain')

	logger.debug(`copyMimes(content=${content}): hasRichType → ${hasRichType}`);
    if (hasRichType && typeof ClipboardItem !== 'undefined' && navigator?.clipboard?.write) {
      try {
        const blobs = Object.fromEntries(types.map((type) => [type, new Blob([content[type]], { type })]))
        await navigator.clipboard.write([new ClipboardItem(blobs)])
		logger.debug(`copyMimes(content=${content}): blobs → ${blobs}`);
        return true
      } catch {
        // fall through to plain-text copy
      }
    }

	logger.error(`Exception in copyMimes(content=${content}): (no error binding)`);
	logger.debug(`<<< Exiting copyMimes(content=${content})`);
    return copy(content['text/plain'] ?? '')
  }

logger.debug(`<<< Exiting useCopy(showDialogIfFailed=${showDialogIfFailed})`);
  return { copy, copyMimes }
}
