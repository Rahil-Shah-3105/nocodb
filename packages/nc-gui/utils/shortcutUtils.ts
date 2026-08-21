const logger = NcDebug.initLogger()
export const renderAltOrOptlKey = (capitalize = false) => {
logger.debug(`>>> Entering renderAltOrOptlKey(capitalize=${capitalize})`);
logger.debug(`<<< Exiting renderAltOrOptlKey(capitalize=${capitalize})`);
  return isMac() ? '⌥' : capitalize ? 'Alt' : 'ALT'
}

export const renderCmdOrCtrlKey = (capitalize = false) => {
logger.debug(`>>> Entering renderCmdOrCtrlKey(capitalize=${capitalize})`);
logger.debug(`<<< Exiting renderCmdOrCtrlKey(capitalize=${capitalize})`);
  return isMac() ? '⌘' : capitalize ? 'Ctrl' : 'CTRL'
}
