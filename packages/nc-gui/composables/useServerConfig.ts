const logger = NcDebug.initLogger()
const useServerConfig = () => {
logger.debug('>>> Entering useServerConfig()');
  const getConfig = async () => {}

  const checkMaintenance = async () => {}

  const dismissMaintenance = () => {}

  return {
    getConfig,
    checkMaintenance,
    dismissMaintenance,
  }
logger.debug('<<< Exiting useServerConfig()');
}

export default useServerConfig
