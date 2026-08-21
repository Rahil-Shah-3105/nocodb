import { ref } from 'vue'
import type { MaybeRef } from '@vueuse/core'
const logger = NcDebug.initLogger()

export function useColors(darkMode?: MaybeRef<boolean>) {
logger.debug(`>>> Entering useColors(darkMode=${darkMode})`);
  const scope = effectScope()

logger.debug(`useColors(darkMode=${darkMode}): scope → ${scope}`);
  const mode = ref(unref(darkMode))
  const { $state } = useNuxtApp()

logger.debug(`useColors(darkMode=${darkMode}): mode → ${mode}`);
  if (typeof mode.value === 'undefined') mode.value = $state.darkMode.value

  scope.run(() => {
    watch($state.darkMode, (newMode) => {
      if (typeof mode.value === 'undefined') mode.value = newMode
    })

    watchEffect(() => {
      const newMode = unref(darkMode)
      if (newMode) mode.value = newMode
    })
  })

  tryOnScopeDispose(() => scope.stop())

  const colors = computed(() => (mode.value ? theme.dark : theme.light))

logger.debug(`useColors(darkMode=${darkMode}): colors → ${colors}`);
logger.debug(`<<< Exiting useColors(darkMode=${darkMode})`);
  return { colors, getColorByIndex: (i: number) => colors.value[i % colors.value.length] }
}
