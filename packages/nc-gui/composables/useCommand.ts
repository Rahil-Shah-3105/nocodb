const logger = NcDebug.initLogger()
export const useCommand = createSharedComposable(() => {
  // Command palette states
  const cmdK = ref(false)
  const cmdL = ref(false)
  const cmdJ = ref(false)

  // Command palette refs
  const commandPalette = ref()

  /**
   * Set the active command view
   */
  const setActiveCmdView = (cmd: CommandPaletteType) => {
	logger.debug(`>>> Entering setActiveCmdView(cmd=${cmd})`);
    if (cmd === 'cmd-k') {
      cmdK.value = true
      cmdL.value = false
      cmdJ.value = false
    } else if (cmd === 'cmd-l') {
      cmdL.value = true
      cmdK.value = false
      cmdJ.value = false
    } else if (cmd === 'cmd-j') {
      cmdK.value = false
      cmdL.value = false
      cmdJ.value = true
    } else {
      cmdL.value = false
      cmdK.value = false
      cmdJ.value = false
	logger.debug(`<<< Exiting setActiveCmdView(cmd=${cmd})`);
    }
  }

  /**
   * Open command palette (Cmd+K)
   */
  const openCommandPalette = () => {
	logger.debug('>>> Entering openCommandPalette()');
    commandPalette.value?.open?.()
	logger.debug('<<< Exiting openCommandPalette()');
  }

  /**
   * Close command palette
   */
  const closeCommandPalette = () => {
	logger.debug('>>> Entering closeCommandPalette()');
    commandPalette.value?.close?.()
	logger.debug('<<< Exiting closeCommandPalette()');
  }

  return {
    // State
    cmdK,
    cmdL,
    cmdJ,
    commandPalette,

    // Methods
    setActiveCmdView,
    openCommandPalette,
    closeCommandPalette,
  }
})
