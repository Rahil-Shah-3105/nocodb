const logger = NcDebug.initLogger()
export function useFileDropToCreateRecords(_options: any) {
logger.debug(`>>> Entering useFileDropToCreateRecords(_options=${_options})`);
  return {
    isProcessing: readonly(ref(false)),
    showFieldSelectDlg: ref(false),
    pendingFiles: readonly(ref<any>([])),
    attachmentFields: computed<any>(() => []),
    handleFileDrop: (_files: any) => {},
    onFieldSelected: (_field: any) => {},
    onFieldSelectCancelled: () => {},
  }
logger.debug(`<<< Exiting useFileDropToCreateRecords(_options=${_options})`);
}
