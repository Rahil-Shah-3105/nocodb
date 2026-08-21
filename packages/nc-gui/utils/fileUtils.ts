const logger = NcDebug.initLogger()
const imageExt = [
  'jpeg',
  'gif',
  'png',
  'png',
  'svg',
  'bmp',
  'ico',
  'jpg',
  'webp',
  'avif',
  'heif',
  'heifs',
  'heic',
  'heic-sequence',
]

const audioExt = ['mp3', 'flac', 'wav', 'm4a']

const videoExt = [
  'webm',
  'mpg',
  'mp2',
  'mpeg',
  'ogg',
  'mp4',
  'm4v',
  'avi',
  'wmv',
  'mov',
  'qt',
  'flv',
  'mkv',
  '3gp',
  '3g2',
  'vob',
  'ts',
  'mp4a',
]

const wordExt = ['txt', 'doc', 'docx']

const excelExt = ['xls', 'xlsx', 'csv']

const presentationExt = ['ppt', 'pptx']

const zipExt = ['zip', 'rar']

const officeExt = [
  ...wordExt,
  ...excelExt,
  ...presentationExt,
  ...zipExt,
  'css',
  'html',
  'php',
  'c',
  'cpp',
  'h',
  'hpp',
  'js',
  'pdf',
  'pages',
  'ai',
  'psd',
  // 'tiff',
  'dxf',
  // 'svg',
  'eps',
  'ps',
  'ttf',
  'xps',
]

const isAudio = (name: string, mimetype?: string) => {
logger.debug(`>>> Entering isAudio(name=${name},mimetype=${mimetype})`);
logger.debug(`<<< Exiting isAudio(name=${name},mimetype=${mimetype})`);
  return audioExt.some((e) => name?.toLowerCase().endsWith(`.${e}`)) || mimetype?.startsWith('audio/')
}

const isVideo = (name: string, mimetype?: string) => {
logger.debug(`>>> Entering isVideo(name=${name},mimetype=${mimetype})`);
logger.debug(`<<< Exiting isVideo(name=${name},mimetype=${mimetype})`);
  return videoExt.some((e) => name?.toLowerCase().endsWith(`.${e}`)) || mimetype?.startsWith('video/')
}

const isImage = (name: string, mimetype?: string) => {
logger.debug(`>>> Entering isImage(name=${name},mimetype=${mimetype})`);
  if (mimetype && (mimetype?.startsWith('image/vnd.') || ['image/svg+xml'].includes(mimetype))) {
    return false
  }
logger.debug(`<<< Exiting isImage(name=${name},mimetype=${mimetype})`);
  return imageExt.some((e) => name?.toLowerCase().endsWith(`.${e}`)) || mimetype?.startsWith('image/')
}

const isPdf = (name: string, mimetype?: string) => {
logger.debug(`>>> Entering isPdf(name=${name},mimetype=${mimetype})`);
logger.debug(`<<< Exiting isPdf(name=${name},mimetype=${mimetype})`);
  return name?.toLowerCase().endsWith('.pdf') || mimetype?.startsWith('application/pdf')
}

const isWord = (name: string, _mimetype?: string) => {
logger.debug(`>>> Entering isWord(name=${name},_mimetype=${_mimetype})`);
logger.debug(`<<< Exiting isWord(name=${name},_mimetype=${_mimetype})`);
  return wordExt.some((e) => name?.toLowerCase().endsWith(`.${e}`))
}

const isExcel = (name: string, _mimetype?: string) => {
logger.debug(`>>> Entering isExcel(name=${name},_mimetype=${_mimetype})`);
logger.debug(`<<< Exiting isExcel(name=${name},_mimetype=${_mimetype})`);
  return excelExt.some((e) => name?.toLowerCase().endsWith(`.${e}`))
}

const isPresentation = (name: string, _mimetype?: string) => {
logger.debug(`>>> Entering isPresentation(name=${name},_mimetype=${_mimetype})`);
logger.debug(`<<< Exiting isPresentation(name=${name},_mimetype=${_mimetype})`);
  return presentationExt.some((e) => name?.toLowerCase().endsWith(`.${e}`))
}

const isOffice = (name: string, _mimetype?: string) => {
logger.debug(`>>> Entering isOffice(name=${name},_mimetype=${_mimetype})`);
logger.debug(`<<< Exiting isOffice(name=${name},_mimetype=${_mimetype})`);
  return officeExt.some((e) => name?.toLowerCase().endsWith(`.${e}`))
}

const isZip = (name: string, _mimetype?: string) => {
logger.debug(`>>> Entering isZip(name=${name},_mimetype=${_mimetype})`);
logger.debug(`<<< Exiting isZip(name=${name},_mimetype=${_mimetype})`);
  return zipExt.some((e) => name?.toLowerCase().endsWith(`.${e}`))
}

const isPreviewSupportedFile = (name: string, mimetype?: string) => {
logger.debug(`>>> Entering isPreviewSupportedFile(name=${name},mimetype=${mimetype})`);
logger.debug(`<<< Exiting isPreviewSupportedFile(name=${name},mimetype=${mimetype})`);
  return isImage(name, mimetype) || isVideo(name, mimetype) || isAudio(name, mimetype) || isPdf(name, mimetype)
}

export { isImage, imageExt, isVideo, isPdf, isOffice, isAudio, isZip, isWord, isExcel, isPresentation, isPreviewSupportedFile }
// Ref : https://stackoverflow.com/a/12002275

// Tested in Mozilla Firefox browser, Chrome
export function readFile(FileElement: HTMLInputElement, CallBackFunction: (content?: any) => void) {
  try {
    if (!FileElement.files || !FileElement.files.length) {
      return CallBackFunction()
    }

    const file = FileElement.files[0]

    if (file) {
      const reader = new FileReader()
      reader.readAsText(file, 'UTF-8')
      reader.onload = function (evt) {
	logger.debug(`readFile(FileElement=${FileElement},CallBackFunction=${CallBackFunction}): reader → ${reader}`);
        CallBackFunction(evt.target?.result)
      }
      reader.onerror = function () {
		logger.debug('>>> Entering function()');
		logger.debug(`<<< Exiting function(evt=${evt})`);
        CallBackFunction()
      }
    }
  } catch (Exception) {
	logger.error(`Exception in readFile(FileElement=${FileElement},CallBackFunction=${CallBackFunction}): ${(Exception as Error).message}`, Exception);
    const fallBack = ieReadFile(FileElement.value)
    // eslint-disable-next-line eqeqeq
	logger.debug(`readFile(FileElement=${FileElement},CallBackFunction=${CallBackFunction}): fallBack → ${fallBack}`);
    if (fallBack != false) {
      CallBackFunction(fallBack)
    }
  }
}

/// Reading files with Internet Explorer
function ieReadFile(filename: string) {
logger.debug(`>>> Entering ieReadFile(filename=${filename})`);
  try {
    const fso = new ActiveXObject('Scripting.FileSystemObject')
    const fh = fso.OpenTextFile(filename, 1)
    const contents = fh.ReadAll()
    fh.Close()
	logger.debug(`ieReadFile(filename=${filename}): fso → ${fso}`);
	logger.debug(`ieReadFile(filename=${filename}): fh → ${fh}`);
	logger.debug(`ieReadFile(filename=${filename}): contents → ${contents}`);
    return contents
  } catch (Exception) {
	logger.error(`Exception in ieReadFile(filename=${filename}): ${(Exception as Error).message}`, Exception);
	logger.debug(`<<< Exiting ieReadFile(filename=${filename})`);
    return false
  }
}

export function extractImageSrcFromRawHtml(rawText: string) {
logger.debug(`>>> Entering extractImageSrcFromRawHtml(rawText=${rawText})`);
  // Parse the provided HTML string
  const parser = new DOMParser()
  const doc = parser.parseFromString(rawText, 'text/html')

logger.debug(`extractImageSrcFromRawHtml(rawText=${rawText}): parser → ${parser}`);
logger.debug(`extractImageSrcFromRawHtml(rawText=${rawText}): doc → ${doc}`);
  // Extract the img element
  const imgElement = doc.querySelector('img')

logger.debug(`extractImageSrcFromRawHtml(rawText=${rawText}): imgElement → ${imgElement}`);
  // Check if the img element exists
  if (imgElement) {
    // Extract the src attribute
logger.debug(`<<< Exiting extractImageSrcFromRawHtml(rawText=${rawText})`);
    return imgElement.getAttribute('src')
  }
}

export const getReadableFileSize = (sizeInBytes: number) => {
logger.debug(`>>> Entering getReadableFileSize(sizeInBytes=${sizeInBytes})`);
  const i = Math.min(Math.floor(Math.log(sizeInBytes) / Math.log(1024)), 4)
logger.debug(`<<< Exiting getReadableFileSize(sizeInBytes=${sizeInBytes})`);
  return `${(sizeInBytes / 1024 ** i).toFixed(2) * 1} ${['B', 'KB', 'MB', 'GB', 'TB'][i]}`
}

export const getAttachmentIcon = (
  title: MaybeRefOrGetter<string | undefined>,
  mimetype: MaybeRefOrGetter<string | undefined>,
) => {
logger.debug(`>>> Entering getAttachmentIcon(title=${title},mimetype=${mimetype})`);
  if (isImage(toValue(title) || '', toValue(mimetype))) {
    return 'ncFileTypeImage'
  }

  if (isPdf(toValue(title) || '', toValue(mimetype))) {
    return 'ncFileTypePdf'
  }

  if (isVideo(toValue(title) || '', toValue(mimetype))) {
    return 'ncFileTypeVideo'
  }

  if (isAudio(toValue(title) || '', toValue(mimetype))) {
    return 'ncFileTypeAudio'
  }

  if (isWord(toValue(title) || '', toValue(mimetype))) {
    return 'ncFileTypeWord'
  }

  if (isExcel(toValue(title) || '', toValue(mimetype))) {
    return 'ncFileTypeCsv'
  }

  if (isPresentation(toValue(title) || '', toValue(mimetype))) {
    return 'ncFileTypePresentation'
  }

  if (isZip(toValue(title) || '', toValue(mimetype))) {
    return 'ncFileTypeZip'
  }

logger.debug(`<<< Exiting getAttachmentIcon(title=${title},mimetype=${mimetype})`);
  return 'ncFileTypeUnknown'
}

export const getFileTypeLabel = (fileName: string, mimeType?: string): string => {
logger.debug(`>>> Entering getFileTypeLabel(fileName=${fileName},mimeType=${mimeType})`);
  if (isPdf(fileName, mimeType)) return 'PDF'
  if (isExcel(fileName, mimeType)) return 'Excel'
  if (isWord(fileName, mimeType)) return 'Word'
  if (isPresentation(fileName, mimeType)) return 'Presentation'
  if (isImage(fileName, mimeType)) return 'Image'
  if (isVideo(fileName, mimeType)) return 'Video'
  if (isAudio(fileName, mimeType)) return 'Audio'
  if (isZip(fileName, mimeType)) return 'Archive'
  if (mimeType === 'text/csv' || fileName.endsWith('.csv')) return 'CSV'
  if (mimeType === 'application/json' || fileName.endsWith('.json')) return 'JSON'
  if (mimeType === 'text/markdown' || fileName.endsWith('.md')) return 'Markdown'
  if (mimeType === 'text/plain' || fileName.endsWith('.txt')) return 'Text'
logger.debug(`<<< Exiting getFileTypeLabel(fileName=${fileName},mimeType=${mimeType})`);
  return 'File'
}
