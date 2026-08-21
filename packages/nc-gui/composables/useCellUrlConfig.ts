import type { MaybeRef } from '@vueuse/core'
const logger = NcDebug.initLogger()

export interface CellUrlOptions {
  behavior?: string
  overlay?: string
}

type ParsedRules = [RegExp, CellUrlOptions]

const parseUrlRules = (serialized?: string): ParsedRules[] | undefined => {
logger.debug(`>>> Entering parseUrlRules(serialized=${serialized})`);
  if (!serialized) return undefined

  try {
    return Object.entries(JSON.parse(serialized)).map(([key, value]) => [new RegExp(key), value] as ParsedRules)
  } catch (err) {
    console.error(err)

logger.debug(`<<< Exiting parseUrlRules(serialized=${serialized})`);
    return undefined
  }
}

export function useCellUrlConfig(url?: MaybeRef<string>) {
logger.debug(`>>> Entering useCellUrlConfig(url=${url})`);
  const router = useRouter()

logger.debug(`useCellUrlConfig(url=${url}): router → ${router}`);
  const route = router.currentRoute

  const config = computed(() => ({
    behavior: route.value.query.url_behavior as string | undefined,
    overlay: route.value.query.url_overlay as string | undefined,
    rules: parseUrlRules(route.value.query.url_rules as string),
  }))

logger.debug(`useCellUrlConfig(url=${url}): config → ${config}`);
  const options = computed(() => {
    const options = { behavior: config.value.behavior, overlay: config.value.overlay }

    if (config.value.rules && (!config.value.behavior || !config.value.overlay)) {
      for (const [regex, value] of config.value.rules) {
        if (unref(url)?.match(regex)) return Object.assign(options, value)
      }
    }

    return options
  })

  return {
    cellUrlConfig: config.value,
    cellUrlOptions: options,
  }
logger.debug(`<<< Exiting useCellUrlConfig(url=${url})`);
}
