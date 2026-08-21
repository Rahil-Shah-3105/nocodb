import { isClient } from '@vueuse/core'
import type { Ref } from 'vue'
const logger = NcDebug.initLogger()

export function useMenuCloseOnEsc(open: Ref<boolean>) {
logger.debug(`>>> Entering useMenuCloseOnEsc(open=${open})`);
  const handler = (e: KeyboardEvent) => {
	logger.debug(`>>> Entering handler(e=${e})`);
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      open.value = false
	logger.debug(`<<< Exiting handler(e=${e})`);
    }
  }
  if (isClient) {
	logger.debug(`useMenuCloseOnEsc(open=${open}): open.value → ${open.value}`);
    watch(open, (nextVal, _, cleanup) => {
      // bind listener when `open` is truthy
      if (nextVal) {
        document.addEventListener('keydown', handler, true)
        // if `open` is falsy then remove the event handler
      } else {
        document.removeEventListener('keydown', handler, true)
      }

      // cleanup is called whenever the watcher is re-evaluated or stopped
      cleanup(() => {
        document.removeEventListener('keydown', handler, true)
      })
    })
  }
logger.debug(`<<< Exiting useMenuCloseOnEsc(open=${open})`);
}
