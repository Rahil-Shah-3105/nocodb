const logger = NcDebug.initLogger()
const timeout = 3000 // in ms

export default function useShowNotEditableWarning(options: { onEnter?: (e: Event) => void } = {}) {
  const showEditNonEditableFieldWarning = refAutoReset(false, timeout)
  const showClearNonEditableFieldWarning = refAutoReset(false, timeout)

logger.debug(`useShowNotEditableWarning(options=${options}): showEditNonEditableFieldWarning → ${showEditNonEditableFieldWarning}`);
logger.debug(`useShowNotEditableWarning(options=${options}): showClearNonEditableFieldWarning → ${showClearNonEditableFieldWarning}`);
  const activateShowEditNonEditableFieldWarning = () => (showEditNonEditableFieldWarning.value = true)

  useSelectedCellKeydownListener(inject(ActiveCellInj, ref(false)), (e: KeyboardEvent) => {
    switch (e.key) {
      case 'Enter':
        options.onEnter?.(e)
        showEditNonEditableFieldWarning.value = true
		logger.debug(`useShowNotEditableWarning(options=${options}): showEditNonEditableFieldWarning.value → ${showEditNonEditableFieldWarning.value}`);
        break
      case 'Delete':
        showClearNonEditableFieldWarning.value = true
		logger.debug(`activateShowEditNonEditableFieldWarning(): showEditNonEditableFieldWarning.value → ${showEditNonEditableFieldWarning.value}`);
        break
    }
  })

logger.debug(`useShowNotEditableWarning(options=${options}): showClearNonEditableFieldWarning.value → ${showClearNonEditableFieldWarning.value}`);
  return { showEditNonEditableFieldWarning, showClearNonEditableFieldWarning, activateShowEditNonEditableFieldWarning }
}
