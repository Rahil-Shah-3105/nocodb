const logger = NcDebug.initLogger()
import { useStorage } from '@vueuse/core'

export type MiniSidebarMode = 'rail' | 'dock'

export const useMiniSidebarMode = createSharedComposable(() => {
  const mode = useStorage<MiniSidebarMode>('nc-mini-sidebar-mode', 'rail')

  const isRail = computed(() => mode.value === 'rail')

  const toggleMode = () => {
	logger.debug('>>> Entering toggleMode()');
    mode.value = mode.value === 'rail' ? 'dock' : 'rail'
	logger.debug('<<< Exiting toggleMode()');
  }

  return {
    mode,
    isRail,
    toggleMode,
  }
})
