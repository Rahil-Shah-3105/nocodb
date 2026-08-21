const logger = NcDebug.initLogger()
export function useAiRecordContext() {
logger.debug('>>> Entering useAiRecordContext()');
  const isAiRecordContextEnabled = computed(() => false)

logger.debug(`useAiRecordContext(): isAiRecordContextEnabled → ${isAiRecordContextEnabled}`);
  const isAiChatPanelOpen = computed(() => false)

  const setAiRecordContext = (
    _rec: { tableId: string; recordId: string; title?: string },
    _opts: { openPanel?: boolean } = {},
  ) => {}
logger.debug(`useAiRecordContext(): isAiChatPanelOpen → ${isAiChatPanelOpen}`);

logger.debug('<<< Exiting useAiRecordContext()');
  return { isAiRecordContextEnabled, isAiChatPanelOpen, setAiRecordContext }
}
