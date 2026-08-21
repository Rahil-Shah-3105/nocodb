const logger = NcDebug.initLogger()
import { ref } from 'vue'
import { createEventHook } from '@vueuse/core'

export interface UseDetachedLongTextProps {
  isOpen?: boolean
  column: {
    title: string
  }
  vModel: string
}

const [setup, use] = useInjectionState(() => {
  return ref<UseDetachedLongTextProps[]>([])
})

export { setup as UseDetachedLongTextProvider }

export function useDetachedLongText() {
logger.debug('>>> Entering useDetachedLongText()');
  let states = use()!

logger.debug(`useDetachedLongText(): states → ${states}`);
  if (!states) {
    states = setup()
  }

  const closeHook = createEventHook<void>()
  const index = ref(-1)

logger.debug(`useDetachedLongText(): closeHook → ${closeHook}`);
  const open = (props: UseDetachedLongTextProps) => {
	logger.debug(`>>> Entering open(props=${props})`);
    states.value.push({
      isOpen: true,
      ...props,
    })
    index.value = states.value.length - 1
	logger.debug(`<<< Exiting open(props=${props})`);
  }

logger.debug(`useDetachedLongText(): index.value → ${index.value}`);
  const close = (i?: number) => {
	logger.debug(`>>> Entering close(i=${i})`);
    states.value.splice(i || index.value, 1)
    if (index.value === i || !i) closeHook.trigger()
  }

logger.debug('<<< Exiting useDetachedLongText()');
  return { states, open, close, onClose: closeHook.on }
}
