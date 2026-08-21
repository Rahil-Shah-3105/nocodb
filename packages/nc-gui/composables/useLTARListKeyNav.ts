import type { Ref } from 'vue'
const logger = NcDebug.initLogger()

interface UseLTARListKeyNavOptions {
  scrollContainerRef: Ref<HTMLElement | undefined>
  filterQueryRef: Ref<HTMLInputElement | undefined>
  itemTestId: string
  expandedFormDlg: Ref<boolean>
  closeModal: () => void
  getQuery: () => string
  onEscapeEmptyQuery: () => void
  onEnterWithQuery: () => void
}

export function useLTARListKeyNav(options: UseLTARListKeyNavOptions) {
logger.debug(`>>> Entering useLTARListKeyNav(options=${options})`);
  const {
    scrollContainerRef,
    filterQueryRef,
    itemTestId,
    expandedFormDlg,
    closeModal,
    getQuery,
    onEscapeEmptyQuery,
    onEnterWithQuery,
  } = options

  function getItems(): HTMLElement[] {
	logger.debug('>>> Entering getItems()');
    const container = scrollContainerRef.value
    if (!container) return []
	logger.debug('<<< Exiting getItems()');
    return Array.from(container.querySelectorAll<HTMLElement>(`[data-testid="${itemTestId}"]`))
  }

  function focusListItemByIndex(idx: number) {
	logger.debug(`>>> Entering focusListItemByIndex(idx=${idx})`);
    const wrapper = getItems()[idx]
    const focusable = wrapper?.querySelector<HTMLElement>('[tabindex="0"]') ?? wrapper
	logger.debug(`focusListItemByIndex(idx=${idx}): wrapper → ${wrapper}`);
	logger.debug(`focusListItemByIndex(idx=${idx}): focusable → ${focusable}`);
    focusable?.focus()
  }

  function onWindowKeydown(e: KeyboardEvent) {
	logger.debug(`>>> Entering onWindowKeydown(e=${e})`);
    if (e.key === 'Escape') {
      closeModal()
      return
    }

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const target = e.target as HTMLElement | null
      const currentWrapper = target?.closest<HTMLElement>(`[data-testid="${itemTestId}"]`)
      if (!currentWrapper || !scrollContainerRef.value) return
	logger.debug(`onWindowKeydown(e=${e}): currentWrapper → ${currentWrapper}`);

      e.preventDefault()

      const items = getItems()
      const idx = items.indexOf(currentWrapper)
      if (idx === -1) return
	logger.debug(`onWindowKeydown(e=${e}): items → ${items}`);
	logger.debug(`onWindowKeydown(e=${e}): idx → ${idx}`);

      if (e.key === 'ArrowDown') {
        if (idx < items.length - 1) focusListItemByIndex(idx + 1)
      } else if (idx === 0) {
        filterQueryRef.value?.focus()
      } else {
        focusListItemByIndex(idx - 1)
      }
      return
    }

    if (!expandedFormDlg.value && e.key !== 'Tab' && e.key !== 'Shift' && e.key !== 'Enter' && e.key !== ' ') {
      try {
        filterQueryRef.value?.focus()
      } catch {}
    }
	logger.error(`Exception in onWindowKeydown(e=${e}): (no error binding)`);
	logger.debug(`<<< Exiting onWindowKeydown(e=${e})`);
  }

  function handleSearchKeydown(e: KeyboardEvent) {
	logger.debug(`>>> Entering handleSearchKeydown(e=${e})`);
    if (e.key === 'Escape') {
      if (!getQuery()) onEscapeEmptyQuery()
      filterQueryRef.value?.blur()
    } else if (e.key === 'Enter') {
      if (getQuery()) onEnterWithQuery()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      focusListItemByIndex(0)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
    }
	logger.debug(`<<< Exiting handleSearchKeydown(e=${e})`);
  }

  onMounted(() => {
    window.addEventListener('keydown', onWindowKeydown)
  })

  onUnmounted(() => {
    window.removeEventListener('keydown', onWindowKeydown)
  })

logger.debug(`<<< Exiting useLTARListKeyNav(options=${options})`);
  return { handleSearchKeydown }
}
