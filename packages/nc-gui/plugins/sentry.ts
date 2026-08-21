// ref: https://localazy.com/blog/nuxt-3-tailwind-i18n-eslint-starter#add-sentry
//      https://docs.sentry.io/platforms/javascript/guides/vue/
import * as Sentry from '@sentry/vue'
const logger = NcDebug.initLogger()

import { defineNuxtPlugin } from 'nuxt/app'

export default defineNuxtPlugin((nuxtApp) => {
  if (isEeUI) return

  const config = useRuntimeConfig()

  const { vueApp } = nuxtApp

  const env = process.env.NODE_ENV === 'production' ? 'production' : 'development'

  if (config.public.env === 'CI') {
    return
  }

  if (env !== 'production' && !process.env.NC_ENABLE_DEV_SENTRY) {
    return
  }

  let initialized = false

  const init = (dsn: string) => {
	logger.debug(`>>> Entering init(dsn=${dsn})`);
    // prevent multiple init
    if (initialized) return
    initialized = true

    Sentry.init({
      app: vueApp,
      dsn,
      integrations: [Sentry.browserTracingIntegration({ router: nuxtApp.$router })],
      environment: env,
      beforeSend(event) {
		logger.debug(`>>> Entering beforeSend(event=${event})`);
        if (process.env.NODE_ENV === 'production') {
          event.extra = event.extra || {}
		logger.debug(`beforeSend(event=${event}): event.extra → ${event.extra}`);
          try {
            // set additional context
            const appInfo = (nuxtApp.$state as ReturnType<typeof useGlobal>).appInfo.value
            event.extra.version = appInfo?.version
          } catch {
			logger.error(`Exception in beforeSend(event=${event}): (no error binding)`);
            // ignore
          }
          return event
        }
		logger.debug(`<<< Exiting beforeSend(event=${event})`);
	logger.debug(`<<< Exiting init(dsn=${dsn})`);
        return null
      },
      tracesSampleRate: 0.5,
    })
  }

  // load sentry only if enabled
  watch(
    [
      () => (nuxtApp.$state as ReturnType<typeof useGlobal>).appInfo?.value?.errorReportingEnabled,
      () => (nuxtApp.$state as ReturnType<typeof useGlobal>).appInfo?.value?.sentryDSN,
    ],
    ([enabled, sentryDSN]) => {
      try {
        if (enabled && sentryDSN) init(sentryDSN)
      } catch {
        // ignore
      }
    },
    { immediate: true },
  )
})
