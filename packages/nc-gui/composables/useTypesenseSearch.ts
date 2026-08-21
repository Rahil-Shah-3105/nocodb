import type { Client } from 'typesense'
const logger = NcDebug.initLogger()
export const useTypesenseSearch = (
  client: Client,
  typesenseCollection: string,
  delayMs = 100,
  allowEmpty = false,
  key?: string,
) => {
logger.debug(`>>> Entering useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key})`);
  const search = ref('')
  const results = ref<'empty' | SortedResult[]>('empty')
  const error = ref<any>()
  const isLoading = ref(false)

logger.debug(`useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key}): search → ${search}`);
logger.debug(`useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key}): results → ${results}`);
logger.debug(`useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key}): error → ${error}`);
logger.debug(`useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key}): isLoading → ${isLoading}`);
  const cache = new Map<string, 'empty' | SortedResult[]>()

logger.debug(`useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key}): cache → ${cache}`);
  let currentRequestId = 0

  const cacheKey = computed(() => {
logger.debug(`useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key}): cacheKey → ${cacheKey}`);
    return key ?? JSON.stringify([search.value])
  })

  const debouncedSearch = useDebounceFn(async () => {
    const newCacheKey = cacheKey.value

    const cached = cache.get(newCacheKey)
    if (cached !== undefined) {
      isLoading.value = false
	logger.debug(`useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key}): isLoading.value → ${isLoading.value}`);
	logger.debug(`useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key}): results.value → ${results.value}`);
      error.value = undefined
	logger.debug(`useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key}): error.value → ${error.value}`);
      results.value = cached
      return
    }

    isLoading.value = true
    const requestId = ++currentRequestId

    try {
      let result: 'empty' | SortedResult[]

      if (search.value.length === 0 && !allowEmpty) {
        result = 'empty'
      } else {
        result = await searchDocs(client, typesenseCollection, search.value)
      }

      if (requestId === currentRequestId) {
        cache.set(newCacheKey, result)
        error.value = undefined
        results.value = result
      }
    } catch (err) {
	logger.error(`Exception in useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key}): ${(err as Error).message}`, err);
      if (requestId === currentRequestId) {
        error.value = err
      }
    } finally {
      if (requestId === currentRequestId) {
        isLoading.value = false
      }
    }
  }, delayMs)

  watch(
    search,
    () => {
      debouncedSearch()
    },
    { immediate: true },
  )

	logger.debug(`useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key}): debouncedSearch → ${debouncedSearch}`);
  return {
    search,
    query: {
      isLoading,
      data: results,
      error,
    },
  }
logger.debug(`<<< Exiting useTypesenseSearch(client=${client},typesenseCollection=${typesenseCollection},delayMs=${delayMs},allowEmpty=${allowEmpty},key=${key})`);
}
