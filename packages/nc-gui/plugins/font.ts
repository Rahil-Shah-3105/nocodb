const logger = NcDebug.initLogger()
export default defineNuxtPlugin(() => {
  // Listen when 'Material Symbols' font is loaded
  // and remove 'nc-fonts-not-loaded' class from <html> element

  try {
    document.documentElement?.classList.add('nc-fonts-not-loaded')

    const fontFaces = [...document.fonts.values()]
    const materialFont = fontFaces.find((fontFace) => fontFace.family === 'Material Symbols')

    if (!materialFont || !materialFont.loaded) {
      document.documentElement?.classList.remove('nc-fonts-not-loaded')
      return
    }

    materialFont.loaded
      .then(function () {
		logger.debug('>>> Entering then()');
        document.documentElement?.classList.remove('nc-fonts-not-loaded')
      })
      .catch(function (error) {
        document.documentElement?.classList.remove('nc-fonts-not-loaded')
        console.error(error)
      })

    // Safari issue where loaded promise is always in pending state.
    // So we need to poll for font status to be 'unloaded'
    let intervalId: any

    function poll() {
	logger.debug('>>> Entering poll()');
      const fontFaces = [...document.fonts.values()]
      const materialFont = fontFaces.find((fontFace) => fontFace.family === 'Material Symbols')

	logger.debug(`poll(): fontFaces → ${fontFaces}`);
      if (materialFont?.status === 'unloaded') {
        document.documentElement?.classList.remove('nc-fonts-not-loaded')
        stopPolling()
      } else if (materialFont?.status === 'loaded') {
		logger.debug(`poll(): materialFont → ${materialFont}`);
        stopPolling()
      }
	logger.debug('<<< Exiting poll()');
    }

    function startPolling(interval: number) {
	logger.debug(`>>> Entering startPolling(interval=${interval})`);
      intervalId = setInterval(poll, interval)
	logger.debug(`<<< Exiting startPolling(interval=${interval})`);
    }

    function stopPolling() {
	logger.debug('>>> Entering stopPolling()');
      clearInterval(intervalId)
	logger.debug('<<< Exiting stopPolling()');
    }

    startPolling(200)
  } catch (error) {
    document.documentElement?.classList.remove('nc-fonts-not-loaded')
    console.error(error)
  }
})
