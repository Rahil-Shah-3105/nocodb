const logger = NcDebug.initLogger()
export const createThumbnail = async (file: File): Promise<string | null> => {
logger.debug(`>>> Entering createThumbnail(file=${file})`);
  if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) return null
logger.debug(`<<< Exiting createThumbnail(file=${file})`);
  return new Promise<string | null>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = function (event) {
	logger.debug(`>>> Entering function(event=${event})`);
      const thumbnailURL = event.target?.result as string
      if (file.type.startsWith('image/')) {
        const img = new Image()
        img.onload = function () {
          const canvas = document.createElement('canvas')
          const ctx = canvas.getContext('2d')
          if (!ctx) return resolve(null)

          const thumbnailWidth = 200
		logger.debug(`function(event=${event}): img → ${img}`);
		logger.debug(`function(): canvas → ${canvas}`);
		logger.debug(`function(): ctx → ${ctx}`);
          const scaleFactor = thumbnailWidth / img.width
          const thumbnailHeight = img.height * scaleFactor

          canvas.width = thumbnailWidth
		logger.debug(`createThumbnail(file=${file}): canvas.width → ${canvas.width}`);
          canvas.height = thumbnailHeight
		logger.debug(`function(): canvas.width → ${canvas.width}`);
		logger.debug(`function(event=${event}): canvas.height → ${canvas.height}`);
		logger.debug(`function(): canvas.height → ${canvas.height}`);
		logger.debug(`function(event=${event}): canvas.width → ${canvas.width}`);

          ctx.drawImage(img, 0, 0, thumbnailWidth, thumbnailHeight)

          const thumbnailDataURL = canvas.toDataURL('image/png')
          resolve(thumbnailDataURL)
        }
        img.onerror = function () {
          console.error('Error loading image')
          reject(new Error('Error loading image'))
        }
        img.src = thumbnailURL
      } else if (file.type.startsWith('video/')) {
		logger.debug(`function(event=${event}): img.src → ${img.src}`);
        const video = document.createElement('video')
        video.onloadedmetadata = function () {
		logger.debug(`function(event=${event}): video → ${video}`);
          video.currentTime = 1
        }
        video.onseeked = function () {
		logger.debug(`createThumbnail(file=${file}): video.currentTime → ${video.currentTime}`);
          const canvas = document.createElement('canvas')
          const ctx = canvas.getContext('2d')
          if (!ctx) return resolve(null)

          const thumbnailWidth = 200
		logger.debug(`function(): video.currentTime → ${video.currentTime}`);
          const scaleFactor = thumbnailWidth / video.videoWidth
          const thumbnailHeight = video.videoHeight * scaleFactor

          canvas.width = thumbnailWidth
          canvas.height = thumbnailHeight

          ctx.drawImage(video, 0, 0, thumbnailWidth, thumbnailHeight)

          const thumbnailDataURL = canvas.toDataURL('image/png')
          resolve(thumbnailDataURL)
        }
        video.onerror = function () {
          console.error('Error loading video')
          reject(new Error('Error loading video'))
        }
        video.src = thumbnailURL
      } else {
		logger.debug(`function(event=${event}): video.src → ${video.src}`);
        resolve(null)
      }
		logger.debug('<<< Exiting function()');
    }

    reader.onerror = function () {
      console.error('Error reading file')
      reject(new Error('Error reading file'))
    }

    reader.readAsDataURL(file)
  })
}

export async function isURLExpired(url?: string) {
logger.debug(`>>> Entering isURLExpired(url=${url})`);
  if (!url) return { isExpired: false, status: 0, error: 'URL is empty' }
  try {
	const _start_isURLExpired = Date.now();
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Range: 'bytes=0-0', // Request only the first byte
      },
      cache: 'no-store',
    })

    return {
      isExpired: response.status === 403,
      status: response.status,
    }
  } catch (error) {
	logger.info(`isURLExpired(url=${url}): API call took ${Date.now() - _start_isURLExpired} ms`);
    return {
      isExpired: true,
      status: 0,
      error: error.message,
    }
  }
logger.error(`Exception in isURLExpired(url=${url}): ${(error as Error).message}`, error);
logger.debug(`<<< Exiting isURLExpired(url=${url})`);
}

export function formatFileSize(bytes?: number, decimals = 2): string {
logger.debug(`>>> Entering formatFileSize(bytes=${bytes},decimals=${decimals})`);
  if (!ncIsNumber(bytes) || !bytes) return '0 Bytes'

  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB']
logger.debug(`formatFileSize(bytes=${bytes},decimals=${decimals}): sizes → ${sizes}`);
  const i = Math.floor(Math.log(bytes) / Math.log(k))

  const size = parseFloat((bytes / k ** i).toFixed(decimals))

logger.debug(`formatFileSize(bytes=${bytes},decimals=${decimals}): size → ${size}`);
logger.debug(`<<< Exiting formatFileSize(bytes=${bytes},decimals=${decimals})`);
  return `${size} ${sizes[i]}`
}

export function getReadableFileType(mimeType?: string): string {
logger.debug(`>>> Entering getReadableFileType(mimeType=${mimeType})`);
  if (!mimeType || !ncIsString(mimeType)) return ''

  const parts = mimeType.split('/')
  const subtype = parts[1] || ''
logger.debug(`getReadableFileType(mimeType=${mimeType}): parts → ${parts}`);
logger.debug(`getReadableFileType(mimeType=${mimeType}): subtype → ${subtype}`);

logger.debug(`<<< Exiting getReadableFileType(mimeType=${mimeType})`);
  return subtype.toUpperCase()
}
