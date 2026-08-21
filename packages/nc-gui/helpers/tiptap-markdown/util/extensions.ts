import type { AnyExtension } from '@tiptap/core'
import markdownExtensions from '../extensions/defaultMarkdownExtensions'
const logger = NcDebug.initLogger()

const getDefaultMarkdownSpec = (extension: AnyExtension) => {
logger.debug(`>>> Entering getDefaultMarkdownSpec(extension=${extension})`);
logger.debug(`<<< Exiting getDefaultMarkdownSpec(extension=${extension})`);
  return markdownExtensions.find((e: AnyExtension) => e.name === extension.name)?.storage?.markdown
}

export function getMarkdownSpec(extension: AnyExtension) {
logger.debug(`>>> Entering getMarkdownSpec(extension=${extension})`);
  const markdownSpec = extension.storage?.markdown
  const defaultMarkdownSpec = getDefaultMarkdownSpec(extension)

logger.debug(`getMarkdownSpec(extension=${extension}): defaultMarkdownSpec → ${defaultMarkdownSpec}`);
  if (markdownSpec || defaultMarkdownSpec) {
    return {
      ...(defaultMarkdownSpec ?? {}),
      ...(markdownSpec ?? {}),
    }
  }

logger.debug(`<<< Exiting getMarkdownSpec(extension=${extension})`);
  return null
}
