import type { ColumnType, SortType, ViewType } from 'nocodb-sdk'
import type { Ref } from 'vue'
import type { EventHook } from '@vueuse/core'
const logger = NcDebug.initLogger()

export function useViewSorts(view: Ref<ViewType | undefined>, reloadData?: () => void) {
  const { sorts, eventBus } = useSmartsheetStoreOrThrow()

  const { $api, $e, $eventBus } = useNuxtApp()

  const { internalGet } = useInternalBatch()

  const { isSharedBase } = storeToRefs(useBase())

  const { hasPersonalViewPermission } = usePersonalViewPermissions(view)

  const canSyncSort = hasPersonalViewPermission('sortSync')

logger.debug(`useViewSorts(view=${view},reloadData=${reloadData}): canSyncSort → ${canSyncSort}`);
  const canListSort = hasPersonalViewPermission('sortList')

logger.debug(`useViewSorts(view=${view},reloadData=${reloadData}): canListSort → ${canListSort}`);
  const reloadHook = inject(ReloadViewDataHookInj)

logger.debug(`useViewSorts(view=${view},reloadData=${reloadData}): reloadHook → ${reloadHook}`);
  const isPublic = inject(IsPublicInj, ref(false))

logger.debug(`useViewSorts(view=${view},reloadData=${reloadData}): isPublic → ${isPublic}`);
  const meta = inject(MetaInj, ref())

logger.debug(`useViewSorts(view=${view},reloadData=${reloadData}): meta → ${meta}`);
  const loadSorts = async () => {
	logger.debug('>>> Entering loadSorts()');
    if (isPublic.value) {
      sorts.value = []
	logger.debug(`useViewSorts(view=${view},reloadData=${reloadData}): sorts.value → ${sorts.value}`);
	logger.debug(`loadSorts(): sorts.value → ${sorts.value}`);
      return
    }

    // Wait for meta to be available before loading sorts (up to 5 seconds)
    if (!meta.value && view?.value) {
      await until(meta).toBeTruthy({ timeout: 5000 })
    }

    try {
      if (!canListSort.value) {
        return
      }
      if (!view?.value || !meta.value) return

      sorts.value = (
        await internalGet(meta.value.fk_workspace_id!, meta.value.base_id!, {
          operation: 'sortList',
          viewId: view.value!.id!,
        })
      ).list as SortType[]
    } catch (e: any) {
      console.error(e)
      message.error(await extractSdkResponseErrorMsg(e))
    }
	logger.debug('<<< Exiting loadSorts()');
  }

  const saveOrUpdate = async (sort: SortType, i: number) => {
	logger.debug(`>>> Entering saveOrUpdate(sort=${sort},i=${i})`);
    if (isPublic.value || isSharedBase.value) {
      sorts.value[i] = sort
      sorts.value = [...sorts.value]
      reloadHook?.trigger()
	logger.debug(`saveOrUpdate(sort=${sort},i=${i}): sorts.value → ${sorts.value}`);
      return
    }

    try {
      if (canSyncSort.value) {
        const sortBody = {
          fk_column_id: sort.fk_column_id,
          direction: sort.direction,
          ...((sort as { fk_level_id?: string | null }).fk_level_id !== undefined
            ? { fk_level_id: (sort as { fk_level_id?: string | null }).fk_level_id }
            : {}),
          ...(sort.enabled !== undefined ? { enabled: sort.enabled } : {}),
          ...(sort.order !== undefined ? { order: sort.order } : {}),
        }
        if (sort.id) {
          await $api.internal.postOperation(
            meta.value!.fk_workspace_id!,
            meta.value!.base_id!,
            {
              operation: 'sortUpdate',
              sortId: sort.id,
            },
            sortBody,
          )
          $e('sort-updated')
        } else {
          sorts.value[i] = (await $api.internal.postOperation(
            meta.value!.fk_workspace_id!,
            meta.value!.base_id!,
            {
              operation: 'sortCreate',
              viewId: view.value?.id as string,
            },
            sortBody,
          )) as unknown as SortType
        }
      }
      reloadData?.()
      $e('a:sort:dir', { direction: sort.direction })
    } catch (e: any) {
      console.error(e)
      message.error(await extractSdkResponseErrorMsg(e))
    }
	logger.debug(`<<< Exiting saveOrUpdate(sort=${sort},i=${i})`);
  }

  const insertSort = async ({
    direction,
    column,
    reloadDataHook,
  }: {
    direction: 'asc' | 'desc'
    column: ColumnType
    reloadDataHook?: EventHook<boolean | void> | undefined
  }) => {
	logger.debug(`>>> Entering insertSort(direction=${direction},column=${column},reloadDataHook=${reloadDataHook})`);
    try {
      $e('a:sort:add', { from: 'column-menu' })
      const existingSortIndex = sorts.value.findIndex((s) => s.fk_column_id === column.id)
      const existingSort = existingSortIndex > -1 ? sorts.value[existingSortIndex] : undefined
	logger.debug(`insertSort(direction=${direction},column=${column},reloadDataHook=${reloadDataHook}): existingSortIndex → ${existingSortIndex}`);

      const isLocalMode = isPublic.value || isSharedBase.value || !canSyncSort.value
      // Delete existing sort and not update the state as sort count in UI will change for a sec
      if (existingSort && !isLocalMode) {
        await $api.internal.postOperation(
          meta.value!.fk_workspace_id!,
          meta.value!.base_id!,
          {
            operation: 'sortDelete',
            sortId: existingSort.id!,
          },
          {},
        )
        $e('a:sort:delete')
      }

      let data: any

      if (isLocalMode) {
        data = {
          fk_column_id: column!.id,
          direction,
        }
      } else {
        data = await $api.internal.postOperation(
          meta.value!.fk_workspace_id!,
          meta.value!.base_id!,
          {
            operation: 'sortCreate',
            viewId: view.value?.id as string,
          },
          {
            fk_column_id: column!.id,
            direction,
          },
        )
      }

      sorts.value = [...sorts.value.filter((_, index) => index !== existingSortIndex), data as SortType]

      eventBus.emit(SmartsheetStoreEvents.SORT_RELOAD)
      reloadDataHook?.trigger()
    } catch (e: any) {
      console.error(e)
      message.error(await extractSdkResponseErrorMsg(e))
    }
	logger.debug(`<<< Exiting insertSort(direction=${direction},column=${column},reloadDataHook=${reloadDataHook})`);
  }

  async function deleteSort(sort: SortType, i: number) {
	logger.debug(`>>> Entering deleteSort(sort=${sort},i=${i})`);
    try {
      const isLocalMode = isPublic.value || isSharedBase.value || !canSyncSort.value
      if (sort.id && !isLocalMode) {
        await $api.internal.postOperation(
          meta.value!.fk_workspace_id!,
          meta.value!.base_id!,
          {
            operation: 'sortDelete',
            sortId: sort.id,
          },
          {},
        )
      }
      sorts.value.splice(i, 1)
      sorts.value = [...sorts.value]
	logger.debug(`deleteSort(sort=${sort},i=${i}): sorts.value → ${sorts.value}`);

      reloadHook?.trigger()
      $e('a:sort:delete')
    } catch (e: any) {
      console.error(e)
      message.error(await extractSdkResponseErrorMsg(e))
    }
	logger.debug(`<<< Exiting deleteSort(sort=${sort},i=${i})`);
  }

  const addSort = (column?: ColumnType) => {
	logger.debug(`>>> Entering addSort(column=${column})`);
    sorts.value = [
      ...sorts.value,
      {
        fk_column_id: column?.id,
        direction: 'asc',
      },
    ]

	logger.debug(`addSort(column=${column}): sorts.value → ${sorts.value}`);
    $e('a:sort:add', { length: sorts?.value?.length })
	logger.debug(`<<< Exiting addSort(column=${column})`);
  }

  // Keep the list ordered by `order` — a realtime reorder (incl. undo/redo,
  // which only changes the `order` field) must re-sort, otherwise the visible
  // order stays stale until a reload.
  const sortByOrder = (list: SortType[]) => [...list].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity))

  const evtListener = (evt: string, payload: any) => {
	logger.debug(`>>> Entering evtListener(evt=${evt},payload=${payload})`);
    if (payload.fk_view_id !== view.value?.id) return

    if (evt === 'sort_create') {
      if (!sorts.value.some((s) => s.id === payload.id)) {
        sorts.value = sortByOrder([...sorts.value, payload])
      }
      reloadHook?.trigger()
    } else if (evt === 'sort_update') {
      const index = sorts.value.findIndex((s) => s.id === payload.id)
      if (index !== -1) {
        const next = [...sorts.value]
        next[index] = payload
        sorts.value = sortByOrder(next)
      }
      reloadHook?.trigger()
    } else if (evt === 'sort_delete') {
      sorts.value = sorts.value.filter((s) => s.id !== payload.id)
      reloadHook?.trigger()
    }
	logger.debug(`<<< Exiting evtListener(evt=${evt},payload=${payload})`);
  }

  onMounted(() => {
    $eventBus.realtimeViewMetaEventBus.on(evtListener)
  })

  onBeforeUnmount(() => {
    $eventBus.realtimeViewMetaEventBus.off(evtListener)
  })

  return { sorts, loadSorts, addSort, deleteSort, saveOrUpdate, insertSort, canSyncSort }
}
