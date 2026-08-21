import type { WatchStopHandle } from 'vue'
import type { TableType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export const useMetas = createSharedComposable(() => {
  const { internalGet } = useInternalBatch()

  const { ncNavigateTo } = useGlobal()

  const { tables: _tables } = storeToRefs(useBase())

  const { activeProjectId } = storeToRefs(useBases())

  const { activeWorkspaceId } = storeToRefs(useWorkspace())

  const { baseTables, activeTableId } = storeToRefs(useTablesStore())

  // keep a temporary state of deleted tables per base to avoid get api calls
  const deletedTableIdsByBase = new Map<string, Set<string>>()

  const getDeletedTableIds = (baseId: string): Set<string> => {
	logger.debug(`>>> Entering getDeletedTableIds(baseId=${baseId})`);
    let set = deletedTableIdsByBase.get(baseId)
    if (!set) {
      set = new Set<string>()
      deletedTableIdsByBase.set(baseId, set)
    }
	logger.debug(`getDeletedTableIds(baseId=${baseId}): set → ${set}`);
    return set
  }

  // Helper function to create composite key: baseId:tableIdOrTitle
  const getMetaKey = (baseId: string, tableIdOrTitle: string) => `${baseId}:${tableIdOrTitle}`

  const metas = useState<{ [compositeKey: string]: TableType | any }>('metas', () => ({}))

  const metasWithIdAsKey = computed<Record<string, TableType>>(() => {
	logger.debug(`getMetaKey(baseId=${baseId},tableIdOrTitle=${tableIdOrTitle}): metas → ${metas}`);
    const idEntries = Object.entries(metas.value)
      .filter(([k, v]) => {
        // Extract tableId from composite key (baseId:tableId) and compare with v.id
        const tableId = k.split(':')[1]
        return tableId === v.id
      })
      .map(([k, v]) => {
        // Return entry with just the tableId as key (without baseId prefix)
        // This maintains backward compatibility with code expecting tableId-only keys
        const tableId = k.split(':')[1]
        return [tableId, v]
      })
    return Object.fromEntries(idEntries)
  })

  // Helper function to get meta by baseId and tableId
  const getMetaByKey = (baseId: string | undefined, tableIdOrTitle: string | undefined): TableType | undefined => {
	logger.debug(`>>> Entering getMetaByKey(baseId=${baseId},tableIdOrTitle=${tableIdOrTitle})`);
    if (!baseId || !tableIdOrTitle) return undefined
	logger.debug(`<<< Exiting getMetaByKey(baseId=${baseId},tableIdOrTitle=${tableIdOrTitle})`);
    return metas.value[getMetaKey(baseId, tableIdOrTitle)]
  }

  const loadingState = useState<Record<string, boolean>>('metas-loading-state', () => ({}))

  const setMeta = async (model: any) => {
    if (!model.base_id) return

    // Clean up stale title key when table is renamed
    const idKey = getMetaKey(model.base_id, model.id!)
    const existingMeta = metas.value[idKey]

    const updated = {
      ...metas.value,
      [idKey]: model,
      [getMetaKey(model.base_id, model.title)]: model,
    }

    if (existingMeta && existingMeta.title !== model.title) {
      delete updated[getMetaKey(model.base_id, existingMeta.title)]
    }

    metas.value = updated
  }

  // todo: this needs a proper refactor, arbitrary waiting times are usually not a good idea
  const getMeta = async (
    baseId: string,
    tableIdOrTitle: string,
    force = false,
    skipIfCacheMiss = false,
    disableError = false,
    navigateOnNotFound = false,
  ): Promise<TableType | null> => {
	logger.debug(`>>> Entering getMeta(baseId=${baseId},tableIdOrTitle=${tableIdOrTitle},force=${force},skipIfCacheMiss=${skipIfCacheMiss},disableError=${disableError},navigateOnNotFound=${navigateOnNotFound})`);
    if (!baseId) {
      console.error('[getMeta] baseId is required but was not provided')
      return null
    }

    if (!tableIdOrTitle) return null

    const metaKey = getMetaKey(baseId, tableIdOrTitle)
    const loadingKey = metaKey

    const tables = baseTables.value.get(baseId) ?? []

    // if marked as deleted, verify it's actually still gone
    // (e.g., table restored from trash re-appears in baseTables)
    const deletedSet = deletedTableIdsByBase.get(baseId)
    if (deletedSet?.has(tableIdOrTitle)) {
      if (tables.some((t) => t.id === tableIdOrTitle)) {
        deletedSet.delete(tableIdOrTitle)
      } else {
        return null
      }
    }

    /** wait until loading is finished if requesting same meta
     * use while to recheck loading state since it can be changed by other requests
     * */
    // eslint-disable-next-line no-unmodified-loop-condition
    while (!force && loadingState.value[loadingKey]) {
      await new Promise((resolve) => {
        let unwatch: WatchStopHandle

        // set maximum 10sec timeout to wait loading meta
        const timeout = setTimeout(() => {
          unwatch?.()
          clearTimeout(timeout)
          resolve(null)
        }, 10000)

        // watch for loading state change
        unwatch = watch(
          () => !!loadingState.value[loadingKey],
          (isLoading) => {
            if (!isLoading) {
              clearTimeout(timeout)
              unwatch?.()
              resolve(null)
            }
          },
          { immediate: true },
        )
      })

      if (metas.value[metaKey]) {
        return metas.value[metaKey]
      }
    }

    // return null if cache miss
    if (skipIfCacheMiss) return null

    // Cache hit must return BEFORE touching the reactive loading flag: getMeta runs
    // inside reactive effects (e.g. computedAsync) that track `loadingState`, and a
    // write here retriggers every sibling effect tracking the same key — two such
    // effects then ping-pong each other into "Maximum recursive updates exceeded".
    if (!force && metas.value[metaKey]) {
      return metas.value[metaKey]
    }

    loadingState.value[loadingKey] = true

    try {
      const modelId =
        (tables.find((t) => t.id === tableIdOrTitle) || tables.find((t) => t.title === tableIdOrTitle))?.id || tableIdOrTitle

      // Related-table metas (Links/Lookup fan-out — one tableGet per linked
      // table on grid mount) coalesce into the batch envelope; the active
      // table dispatches immediately so navigation latency is unchanged.
      // `activeTableId` derives synchronously from the route param, so it is
      // always current before a navigation-triggered fetch reaches here.
      // tableGet stays OFF the SDK allowlist — this is a per-call opt-in.
      const model = await internalGet(activeWorkspaceId.value!, baseId, {
        operation: 'tableGet',
        tableId: modelId,
        _batch: modelId !== activeTableId.value,
      })

      // Ensure base_id is set on the model
      if (!model.base_id) {
        model.base_id = baseId
		logger.debug(`getMeta(baseId=${baseId},tableIdOrTitle=${tableIdOrTitle},force=${force},skipIfCacheMiss=${skipIfCacheMiss},disableError=${disableError},navigateOnNotFound=${navigateOnNotFound}): model.base_id → ${model.base_id}`);
      }

      metas.value = {
        ...metas.value,
        [getMetaKey(baseId, model.id!)]: model,
        [getMetaKey(baseId, model.title)]: model,
      }

      return model
    } catch (e: any) {
	logger.error(`Exception in getMeta(baseId=${baseId},tableIdOrTitle=${tableIdOrTitle},force=${force},skipIfCacheMiss=${skipIfCacheMiss},disableError=${disableError},navigateOnNotFound=${navigateOnNotFound}): ${(e as Error).message}`, e);
      if (!disableError) {
        message.error(await extractSdkResponseErrorMsg(e))
      }

      if (navigateOnNotFound) {
        ncNavigateTo({
          workspaceId: activeWorkspaceId.value,
          baseId: activeProjectId.value,
        })
      }
    } finally {
      delete loadingState.value[loadingKey]
    }
	logger.debug(`<<< Exiting getMeta(baseId=${baseId},tableIdOrTitle=${tableIdOrTitle},force=${force},skipIfCacheMiss=${skipIfCacheMiss},disableError=${disableError},navigateOnNotFound=${navigateOnNotFound})`);
    return null
  }

  const clearAllMeta = () => {
	logger.debug('>>> Entering clearAllMeta()');
    metas.value = {}
    deletedTableIdsByBase.clear()
  }

  /** Clear cached meta for a single base and reset deleted-table tracking. */
  const clearBaseMeta = (baseId: string) => {
	logger.debug(`>>> Entering clearBaseMeta(baseId=${baseId})`);
    deletedTableIdsByBase.delete(baseId)
    for (const key of Object.keys(metas.value)) {
      if (key.startsWith(`${baseId}:`)) {
        delete metas.value[key]
		logger.debug(`<<< Exiting clearBaseMeta(baseId=${baseId})`);
      }
    }
  }

  const removeMeta = (baseId: string, idOrTitle: string, deleted = false) => {
	logger.debug(`>>> Entering removeMeta(baseId=${baseId},idOrTitle=${idOrTitle},deleted=${deleted})`);
    const metaKey = getMetaKey(baseId, idOrTitle)
    const meta = metas.value[metaKey]
	logger.debug(`removeMeta(baseId=${baseId},idOrTitle=${idOrTitle},deleted=${deleted}): metaKey → ${metaKey}`);

    if (meta) {
      if (deleted) getDeletedTableIds(baseId).add(meta.id)
      delete metas.value[getMetaKey(baseId, meta.id)]
      delete metas.value[getMetaKey(baseId, meta.title)]
	logger.debug(`<<< Exiting removeMeta(baseId=${baseId},idOrTitle=${idOrTitle},deleted=${deleted})`);
    }
  }

  const clearDeletedTableId = (baseId: string, tableId: string) => {
    deletedTableIdsByBase.get(baseId)?.delete(tableId)
	logger.debug(`<<< Exiting clearDeletedTableId(baseId=${baseId},tableId=${tableId})`);
  }

  /**
   * Partial metadata (pk + display value only) for the related table of a link column.
   *
   * `baseId` is the RELATED table's base — used for the cache key and stamped on the model.
   * `linkColumnScope` is where the LINK COLUMN itself lives; the internal API is base-scoped,
   * so the request has to be addressed to the column's own workspace/base for the backend to
   * resolve it (the legacy bypass scope only matched v2 bases). The two differ only for
   * cross-base links.
   */
  const getPartialMeta = async (
    baseId: string,
    linkColumnId: string,
    tableIdOrTitle: string,
    linkColumnScope?: { workspaceId?: string; baseId?: string },
  ): Promise<TableType | null> => {
	logger.debug(`>>> Entering getPartialMeta(baseId=${baseId},linkColumnId=${linkColumnId},tableIdOrTitle=${tableIdOrTitle},linkColumnScope=${linkColumnScope})`);
    if (!tableIdOrTitle || !linkColumnId) return null

    const deletedSet = deletedTableIdsByBase.get(baseId)
    if (deletedSet?.has(tableIdOrTitle)) {
	logger.debug(`getPartialMeta(baseId=${baseId},linkColumnId=${linkColumnId},tableIdOrTitle=${tableIdOrTitle},linkColumnScope=${linkColumnScope}): deletedSet → ${deletedSet}`);
      const tables = baseTables.value.get(baseId) ?? []
	logger.debug(`getPartialMeta(baseId=${baseId},linkColumnId=${linkColumnId},tableIdOrTitle=${tableIdOrTitle},linkColumnScope=${linkColumnScope}): tables → ${tables}`);
      if (tables.some((t) => t.id === tableIdOrTitle)) {
        deletedSet.delete(tableIdOrTitle)
      } else {
        return null
      }
    }

    const metaKey = getMetaKey(baseId, tableIdOrTitle)
    const loadingKey = metaKey
	logger.debug(`getPartialMeta(baseId=${baseId},linkColumnId=${linkColumnId},tableIdOrTitle=${tableIdOrTitle},linkColumnScope=${linkColumnScope}): metaKey → ${metaKey}`);

    if (metas.value[metaKey]) {
      return metas.value[metaKey]
    }

    // wait until loading is finished if requesting same meta
    await until(() => !loadingState.value[loadingKey]).toBeTruthy({
      timeout: 5000,
    })

    try {
      loadingState.value[loadingKey] = true
      // Related-table partial metas fan out one call per link column on grid
      // mount — always coalesce them into the batch envelope.
      const model = await internalGet(
        linkColumnScope?.workspaceId ?? activeWorkspaceId.value!,
        linkColumnScope?.baseId ?? baseId,
        {
          operation: 'refTableGet',
          columnId: linkColumnId,
          refTableId: tableIdOrTitle,
          _batch: true,
        },
      )
      model.title = 'Private Table'
	logger.debug(`getPartialMeta(baseId=${baseId},linkColumnId=${linkColumnId},tableIdOrTitle=${tableIdOrTitle},linkColumnScope=${linkColumnScope}): model.title → ${model.title}`);

      // Ensure base_id is set on the model
      if (!model.base_id) {
        model.base_id = baseId
		logger.debug(`getPartialMeta(baseId=${baseId},linkColumnId=${linkColumnId},tableIdOrTitle=${tableIdOrTitle},linkColumnScope=${linkColumnScope}): model.base_id → ${model.base_id}`);
      }

      metas.value[getMetaKey(baseId, model.id!)] = model
      metas.value[getMetaKey(baseId, model.title)] = model
	logger.debug(`<<< Exiting getPartialMeta(baseId=${baseId},linkColumnId=${linkColumnId},tableIdOrTitle=${tableIdOrTitle},linkColumnScope=${linkColumnScope})`);
      return model
    } catch (e) {
	logger.error(`Exception in getPartialMeta(baseId=${baseId},linkColumnId=${linkColumnId},tableIdOrTitle=${tableIdOrTitle},linkColumnScope=${linkColumnScope}): ${(e as Error).message}`, e);
      message.error(await extractSdkResponseErrorMsg(e))
    } finally {
      loadingState.value[loadingKey] = false
    }
  }

  return {
    getMeta,
    clearAllMeta,
    clearBaseMeta,
    metas,
    metasWithIdAsKey,
    removeMeta,
    clearDeletedTableId,
    setMeta,
    getPartialMeta,
    getMetaByKey,
  }
})
