import type { AttachmentType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

/**
 * CE stub — attaching files to comments is an EE/paid feature. In CE the UI is
 * never rendered (`isCommentAttachmentsEnabled` is false) and every action is a
 * no-op. The EE implementation lives in `ee/composables/useCommentAttachments.ts`.
 */
export function useCommentAttachments() {
logger.debug('>>> Entering useCommentAttachments()');
  const isCommentAttachmentsEnabled = computed(() => false)

logger.debug(`useCommentAttachments(): isCommentAttachmentsEnabled → ${isCommentAttachmentsEnabled}`);
  const pendingAttachments = ref<AttachmentType[]>([])

logger.debug(`useCommentAttachments(): pendingAttachments → ${pendingAttachments}`);
  const isUploading = ref(false)

logger.debug(`useCommentAttachments(): isUploading → ${isUploading}`);
  const openFilePicker = () => {}

  const handlePaste = (_e: ClipboardEvent) => {}

  const handleDrop = (_e: DragEvent) => {}

  const uploadFiles = async (_files: File[] | FileList) => {}

  const removeAttachment = (_index: number) => {}

  const clearAttachments = () => {
	logger.debug('>>> Entering clearAttachments()');
    pendingAttachments.value = []
	logger.debug('<<< Exiting clearAttachments()');
  }

  return {
    isCommentAttachmentsEnabled,
    pendingAttachments,
    isUploading,
    openFilePicker,
    handlePaste,
    handleDrop,
    uploadFiles,
    removeAttachment,
    clearAttachments,
  }
logger.debug('<<< Exiting useCommentAttachments()');
}
