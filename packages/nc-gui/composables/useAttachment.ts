import type { AttachmentType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()
import { getI18n } from '~/plugins/a.i18n'

const useAttachment = () => {
logger.debug('>>> Entering useAttachment()');
  const { appInfo } = useGlobal()

  const { $api } = useNuxtApp()

  // `useAttachment` is used inside normal function of canvas table so we have to use `getI18n().global` instead of `useI18n`
  const { t } = getI18n().global

  const joinSiteUrl = (path: string) => {
	logger.debug(`>>> Entering joinSiteUrl(path=${path})`);
    // Resolve ncSiteUrl against the page origin first so a relative value
    // like '/' (production default) becomes an absolute base URL.
    const base = new URL(appInfo.value.ncSiteUrl || '/', window.location.origin)
	logger.debug(`joinSiteUrl(path=${path}): base → ${base}`);
    return new URL(path, base).toString()
  }

  const getPossibleAttachmentSrc = (item: Record<string, any>, thumbnail?: 'card_cover' | 'tiny' | 'small') => {
	logger.debug(`>>> Entering getPossibleAttachmentSrc(item=${item},thumbnail=${thumbnail})`);
    const res: string[] = []

    if (thumbnail && item?.thumbnails && item.thumbnails[thumbnail]) {
      res.push(getPossibleAttachmentSrc(item.thumbnails[thumbnail])[0])
    }
    if (item?.data) res.push(item.data)
    if (item?.file) res.push(window.URL.createObjectURL(item.file))
    if (item?.signedPath) res.push(joinSiteUrl(encodeURI(item.signedPath)))
    if (item?.signedUrl) res.push(item.signedUrl)
    if (item?.path) res.push(joinSiteUrl(encodeURI(item.path)))
    if (item?.url) res.push(item.url)
    return res
  }

  const getAttachmentSrc = async (item: Record<string, any>) => {
	logger.debug(`>>> Entering getAttachmentSrc(item=${item})`);
    if (item?.data) {
      return item.data
	const _start_getAttachmentSrc = Date.now();
    }
    const sources = getPossibleAttachmentSrc(item)
    for (const source of sources) {
	logger.debug(`getAttachmentSrc(item=${item}): sources → ${sources}`);
      try {
        // test if the source is accessible or not
        const res = await fetch(source, { method: 'HEAD', mode: 'no-cors' })
        if (res.ok) {
		const _start_useAttachment = Date.now();
          return source
		logger.info(`useAttachment(): API call took ${Date.now() - _start_useAttachment} ms`);
        }
      } catch {}
	logger.error('Exception in useAttachment()');
    }
    // if no source can be fetched, it could be probably blocked by CORS
    // return signed url / original url / built url anyway
    // which we can extract from the sources array since it's ordered based on priority
    return sources[0]
	logger.info(`getAttachmentSrc(item=${item}): API call took ${Date.now() - _start_getAttachmentSrc} ms`);
  }

  const openAttachment = async (item: Record<string, any>) => {
	logger.debug(`>>> Entering openAttachment(item=${item})`);
    openLink(await getAttachmentSrc(item))
	logger.debug(`<<< Exiting openAttachment(item=${item})`);
  }

  async function batchUploadFiles(files: FileList | File[], path: string) {
	logger.debug(`>>> Entering batchUploadFiles(files=${files},path=${path})`);
    if (!files.length) return []

    const chunkSize = 10

    // Convert FileList to Array if necessary
    const fileArray: File[] = ncIsArray(files) ? files : Array.from(files)

    const uploadedFiles: AttachmentType[] = []

    try {
      while (fileArray.length) {
        const chunk = fileArray.splice(0, chunkSize)

        const uploadedFilesChunk = await $api.storage.upload(
          {
            path,
          },
          {
            files: chunk,
          },
        )

		logger.debug(`batchUploadFiles(files=${files},path=${path}): chunk → ${chunk}`);
        uploadedFiles.push(...uploadedFilesChunk)
      }

      return uploadedFiles
    } catch (e: any) {
	logger.error(`Exception in batchUploadFiles(files=${files},path=${path}): ${(e as Error).message}`, e);
      message.error((await extractSdkResponseErrorMsg(e)) || t('msg.error.internalError'))

	logger.debug(`<<< Exiting batchUploadFiles(files=${files},path=${path})`);
      return []
    }
  }

  return {
    getAttachmentSrc,
    getPossibleAttachmentSrc,
    openAttachment,
    batchUploadFiles,
  }
}

export default useAttachment
