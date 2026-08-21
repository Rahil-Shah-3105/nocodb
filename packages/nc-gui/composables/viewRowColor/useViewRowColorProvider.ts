const logger = NcDebug.initLogger()
export function useViewRowColorProvider(_params: { shared?: boolean }) {
logger.debug(`>>> Entering useViewRowColorProvider(_params=${_params})`);
  const reloadRowColorInfo = async () => {}

logger.debug(`<<< Exiting useViewRowColorProvider(_params=${_params})`);
  return { reloadRowColorInfo }
}
