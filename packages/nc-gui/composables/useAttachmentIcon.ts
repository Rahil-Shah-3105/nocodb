const logger = NcDebug.initLogger()
export const useAttachmentIcon = (
  title: MaybeRefOrGetter<string | undefined>,
  mimetype: MaybeRefOrGetter<string | undefined>,
) => {
logger.debug(`>>> Entering useAttachmentIcon(title=${title},mimetype=${mimetype})`);
logger.debug(`<<< Exiting useAttachmentIcon(title=${title},mimetype=${mimetype})`);
  return computed<keyof typeof iconMap>(() => {
    return getAttachmentIcon(title, mimetype)
  })
}
