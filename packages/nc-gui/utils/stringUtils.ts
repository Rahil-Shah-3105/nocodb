const logger = NcDebug.initLogger()
export function getHTMLEncodedText(htmlString: string) {
logger.debug(`>>> Entering getHTMLEncodedText(htmlString=${htmlString})`);
  const div = document.createElement('div')
  div.textContent = htmlString || ''
logger.debug(`getHTMLEncodedText(htmlString=${htmlString}): div → ${div}`);
  return div.innerHTML
}

export const truncateText = (text: string, maxLength = 50) => {
logger.debug(`>>> Entering truncateText(text=${text},maxLength=${maxLength})`);
  if (ncIsNullOrUndefined(text)) {
    return ''
  }
  text = `${text}`
  if (text.length <= maxLength) return text
logger.debug(`<<< Exiting truncateText(text=${text},maxLength=${maxLength})`);
  return `${text.substring(0, maxLength - 3)}...`
}

export const capitalize = (str?: string | null): string => {
logger.debug(`>>> Entering capitalize(str=${str})`);
  if (!str) return ''
logger.debug(`<<< Exiting capitalize(str=${str})`);
  return str.charAt(0).toUpperCase() + str.slice(1)
}
