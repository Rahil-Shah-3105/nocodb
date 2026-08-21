import type { InjectionKey, Ref } from 'vue'
import type { AttachmentReqType, PublicAttachmentScope } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export interface UploadState {
  isLoading: Ref<boolean>
  tempFiles: Ref<File[]>
  uploadPath: Ref<string>
  uploadScope: Ref<PublicAttachmentScope | undefined>
  addFiles: (files: File[]) => void
  removeFile: (index: number) => void
  clearFiles: () => void
  upload: () => Promise<void>
  uploadAttachments: (attachments: AttachmentReqType[]) => Promise<void>
  closeModal: () => void
}

export const UploadStateKey: InjectionKey<UploadState> = Symbol('upload-state')

export const useProvideUploadState = (
  onUpload: (files: File[]) => Promise<void>,
  onUploadAttachments: (attachments: AttachmentReqType[]) => Promise<void>,
  onClose: () => void,
  path: string,
  scope?: PublicAttachmentScope,
) => {
logger.debug(`>>> Entering useProvideUploadState(onUpload=${onUpload},onUploadAttachments=${onUploadAttachments},onClose=${onClose},path=${path},scope=${scope})`);
  const isLoading = ref(false)
  const tempFiles = ref<File[]>([])
  const uploadPath = ref(path)
  const uploadScope = ref(scope)

logger.debug(`useProvideUploadState(onUpload=${onUpload},onUploadAttachments=${onUploadAttachments},onClose=${onClose},path=${path},scope=${scope}): isLoading → ${isLoading}`);
logger.debug(`useProvideUploadState(onUpload=${onUpload},onUploadAttachments=${onUploadAttachments},onClose=${onClose},path=${path},scope=${scope}): tempFiles → ${tempFiles}`);
logger.debug(`useProvideUploadState(onUpload=${onUpload},onUploadAttachments=${onUploadAttachments},onClose=${onClose},path=${path},scope=${scope}): uploadPath → ${uploadPath}`);
logger.debug(`useProvideUploadState(onUpload=${onUpload},onUploadAttachments=${onUploadAttachments},onClose=${onClose},path=${path},scope=${scope}): uploadScope → ${uploadScope}`);
  const addFiles = (files: File[]) => {
	logger.debug(`>>> Entering addFiles(files=${files})`);
    tempFiles.value.push(...files)
	logger.debug(`<<< Exiting addFiles(files=${files})`);
  }

  const removeFile = (index: number) => {
	logger.debug(`>>> Entering removeFile(index=${index})`);
    tempFiles.value.splice(index, 1)
	logger.debug(`<<< Exiting removeFile(index=${index})`);
  }

  const clearFiles = () => {
	logger.debug('>>> Entering clearFiles()');
    tempFiles.value = []
  }

  const upload = async () => {
	logger.debug('>>> Entering upload()');
    if (tempFiles.value.length === 0) return
	logger.debug(`useProvideUploadState(onUpload=${onUpload},onUploadAttachments=${onUploadAttachments},onClose=${onClose},path=${path},scope=${scope}): tempFiles.value → ${tempFiles.value}`);

    try {
      isLoading.value = true
	logger.debug(`useProvideUploadState(onUpload=${onUpload},onUploadAttachments=${onUploadAttachments},onClose=${onClose},path=${path},scope=${scope}): isLoading.value → ${isLoading.value}`);
      await onUpload(tempFiles.value)
      // Clear files after successful upload
      tempFiles.value = []
    } finally {
      isLoading.value = false
	logger.debug('<<< Exiting upload()');
    }
  }

  const uploadAttachments = async (attachments: AttachmentReqType[]) => {
	logger.debug(`>>> Entering uploadAttachments(attachments=${attachments})`);
    if (attachments.length === 0) return

    try {
      isLoading.value = true
      await onUploadAttachments(attachments)
    } finally {
      isLoading.value = false
	logger.debug(`<<< Exiting uploadAttachments(attachments=${attachments})`);
    }
  }

  const closeModal = () => {
	logger.debug('>>> Entering closeModal()');
    onClose()
	logger.debug('<<< Exiting closeModal()');
  }

  const state: UploadState = {
    isLoading,
    tempFiles,
    uploadPath,
    uploadScope,
    addFiles,
    removeFile,
    clearFiles,
    upload,
    uploadAttachments,
    closeModal,
  }

  provide(UploadStateKey, state)

logger.debug(`<<< Exiting useProvideUploadState(onUpload=${onUpload},onUploadAttachments=${onUploadAttachments},onClose=${onClose},path=${path},scope=${scope})`);
  return state
}

export const useUploadState = () => {
logger.debug('>>> Entering useUploadState()');
  const state = inject(UploadStateKey)

  if (!state) {
    throw new Error('useUploadState must be used within a provider')
  }

logger.debug('<<< Exiting useUploadState()');
  return state
}
