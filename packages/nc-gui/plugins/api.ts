import type { Api } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

const apiPlugin = (nuxtApp) => {
logger.debug(`>>> Entering apiPlugin(nuxtApp=${nuxtApp})`);
  const { api } = useApi()

  /** injects a global api instance */
  nuxtApp.provide('api', api)
logger.debug(`<<< Exiting apiPlugin(nuxtApp=${nuxtApp})`);
}

declare module _NuxtApp {
  interface NuxtApp {
    $api: Api<any>
  }
}

export { apiPlugin }

export default defineNuxtPlugin(function (nuxtApp) {
logger.debug('>>> Entering defineNuxtPlugin()');
  if (!isEeUI) return apiPlugin(nuxtApp)
})
