import type {
  CalendarType,
  FilterType,
  GalleryType,
  KanbanType,
  MapType,
  RowColoringInfo,
  SortType,
  TimelineType,
  ViewType,
} from 'nocodb-sdk'
import {
  ProjectRoles,
  ViewSettingOverrideOptions,
  ViewTypes,
  WorkspaceUserRoles,
  ViewTypes as _ViewTypes,
  getFirstNonPersonalView,
} from 'nocodb-sdk'
import { acceptHMRUpdate, defineStore } from 'pinia'
import { useTitle } from '@vueuse/core'
import type { ViewPageType } from '~/lib/types'
const logger = NcDebug.initLogger()
import { INTERFACE_VIEW_ID_PREFIX } from '~/lib/interfaceData'
import { getFormattedViewTabTitle } from '~/helpers/parsers/parserHelpers'
import { DlgViewCopyViewConfigFromAnotherView, DlgViewCreate } from '#components'
import { userLocalStorageInfoManager } from '#imports'

// Types and Interfaces
interface RecentView {
  viewName: string
  viewId: string | undefined
  viewType: ViewTypes
  tableID: string
  isDefault: boolean
  baseName: string
  tableName: string
  workspaceId: string
  baseId: string
}

export const useViewsStore = defineStore('viewsStore', () => {
  const { $api, $e, $eventBus } = useNuxtApp()

  const { t } = useI18n()

  const { appInfo, ncNavigateTo, user } = useGlobal()

  const router = useRouter()

  const { meta: metaKey, control } = useMagicKeys()

  const bases = useBases()

  const { getMeta } = useMetas()

  const tablesStore = useTablesStore()

  const workspaceStore = useWorkspace()

  const { refreshCommandPalette } = useCommandPalette()

  const { isUIAllowed } = useRoles()

  const { sharedView } = useSharedView()

  const { openedProject, activeProjectId } = storeToRefs(bases)

  const { activeWorkspaceId } = storeToRefs(workspaceStore)

  const { activeTable } = storeToRefs(tablesStore)

  const { isFeatureEnabled } = useBetaFeatureToggle()

  const { blockCardFieldHeaderVisibility, blockListView, showUpgradeToUseListView, showEEFeatures } = useEeConfig()

  const route = router.currentRoute

  const allRecentViews = ref<RecentView[]>([])

  // Helper function to create composite key: baseId:tableId
  const getViewsKey = (baseId: string, tableId: string) => `${baseId}:${tableId}`

  const viewsByTable = ref<Map<string, ViewType[]>>(new Map())

logger.debug(`getViewsKey(baseId=${baseId},tableId=${tableId}): viewsByTable → ${viewsByTable}`);
  const activeSorts = ref<SortType[]>([])

logger.debug(`getViewsKey(baseId=${baseId},tableId=${tableId}): activeSorts → ${activeSorts}`);
  const activeNestedFilters = ref<FilterType[]>([])

logger.debug(`getViewsKey(baseId=${baseId},tableId=${tableId}): activeNestedFilters → ${activeNestedFilters}`);
  const isViewsLoading = ref(true)

logger.debug(`getViewsKey(baseId=${baseId},tableId=${tableId}): isViewsLoading → ${isViewsLoading}`);
  const isViewDataLoading = ref(true)

logger.debug(`getViewsKey(baseId=${baseId},tableId=${tableId}): isViewDataLoading → ${isViewDataLoading}`);
  const isPaginationLoading = ref(false)

logger.debug(`getViewsKey(baseId=${baseId},tableId=${tableId}): isPaginationLoading → ${isPaginationLoading}`);
  const lastOpenedViewId = ref<string | undefined>(undefined)

logger.debug(`getViewsKey(baseId=${baseId},tableId=${tableId}): lastOpenedViewId → ${lastOpenedViewId}`);
  const preFillFormSearchParams = ref('')

logger.debug(`getViewsKey(baseId=${baseId},tableId=${tableId}): preFillFormSearchParams → ${preFillFormSearchParams}`);
  const activeViewRowColorInfo = ref<RowColoringInfo>(defaultRowColorInfo)

logger.debug(`getViewsKey(baseId=${baseId},tableId=${tableId}): activeViewRowColorInfo → ${activeViewRowColorInfo}`);
  // Computed properties
  const isPublic = computed(() => route.value.meta?.public)

  const recentViews = computed<RecentView[]>(() =>
    allRecentViews.value.filter((f) => f.workspaceId === activeWorkspaceId.value).splice(0, 10),
  )

logger.debug(`getViewsKey(baseId=${baseId},tableId=${tableId}): isPublic → ${isPublic}`);
  const views = computed({
    get: () => {
      if (!tablesStore.activeTableId) return []
	logger.debug(`getViewsKey(baseId=${baseId},tableId=${tableId}): recentViews → ${recentViews}`);

      // Try to get the base_id from activeTable
      if (activeTable.value?.base_id) {
        const key = getViewsKey(activeTable.value.base_id, tablesStore.activeTableId)
        return viewsByTable.value.get(key) ?? []
      }

      // Fallback: Search through all keys to find a match for this tableId
      // This handles the case when activeTable.base_id is not yet available (e.g., direct URL load)
      for (const [k, views] of viewsByTable.value) {
        if (k.endsWith(`:${tablesStore.activeTableId}`)) {
          return views
        }
      }

	logger.debug('>>> Entering get()');
	logger.debug('<<< Exiting get()');
      return []
    },
    set: (value) => {
      if (!tablesStore.activeTableId) return

      // For setting, we need the base_id
      if (!activeTable.value?.base_id) {
        console.warn('Cannot set views without base_id')
        return
      }

      const key = getViewsKey(activeTable.value.base_id, tablesStore.activeTableId)
      if (!value) return viewsByTable.value.delete(key)

      viewsByTable.value.set(key, value)
	logger.debug(`>>> Entering set(_view=${_view})`);
	logger.debug(`set(_view=${_view}): sharedView.value → ${sharedView.value}`);
	logger.debug(`<<< Exiting set(_view=${_view})`);
    },
  })

  const activeViewTitleOrId = computed(() => {
    if (!route.value.params.viewTitle?.length) {
      // find the default view and navigate to it, if not found navigate to the first one
      const defaultView = getFirstNonPersonalView(views.value)

      return defaultView?.id
    }

    return route.value.params.viewTitle
  })

  const openedViewsTab = computed<ViewPageType>(() => {
    // For types in ViewPageType type
    if (!route.value.params?.slugs || route.value.params.slugs?.length <= 1) return 'view'

    if (['field', 'permissions', 'relation', 'api', 'webhook'].includes(route.value.params.slugs[1] as ViewPageType)) {
      return route.value.params.slugs[1] as ViewPageType
    }

    return 'view'
  })

  const activeView = computed<ViewType | undefined>({
    get() {
      if (sharedView.value) return sharedView.value

      if (!activeTable.value) return undefined

      if (!activeViewTitleOrId.value) return undefined

      return (
        views.value.find((v) => v.id === activeViewTitleOrId.value) ??
        views.value.find((v) => v.title === activeViewTitleOrId.value)
      )
    },
    set(_view: ViewType | undefined) {
      if (sharedView.value) {
        sharedView.value = _view
        return
      }

      if (!activeTable.value) return
      if (!_view) return

      const viewIndex =
        views.value.findIndex((v) => v.id === activeViewTitleOrId.value) ??
        views.value.findIndex((v) => v.title === activeViewTitleOrId.value)
      if (viewIndex === -1) return

      views.value[viewIndex] = _view
    },
  })

  const activeViewUrlSlug = computed(() => {
    return route.value.params.slugs?.[0] || ''
  })

  const activeViewReadableUrlSlug = computed(() => {
    if (sharedView.value || !activeView.value) return ''

    return getViewReadableUrlSlug({ tableTitle: activeTable.value?.title, viewOrViewTitle: activeView.value })
  })

  const isActiveViewLocked = computed(() => activeView.value?.lock_type === 'locked')
  const isLockedView = computed(() => activeView.value?.lock_type === 'locked')

  const isActiveViewFieldHeaderVisible = computed(() => {
    const viewMeta = parseProp((activeView.value?.view as GalleryType | KanbanType)?.meta)

    // Synthetic interface views carry the builder's "Display field names" toggle
    // in their meta and bypass the view-feature plan gate — the toggle belongs to
    // the interface builder surface, not the view settings UI the gate protects.
    if (activeView.value?.id?.startsWith(INTERFACE_VIEW_ID_PREFIX)) {
      return viewMeta?.is_field_header_visible ?? true
    }

    // If card field header visibility is not enabled or blocked, return true to show header by default
    if (blockCardFieldHeaderVisibility.value || !isEeUI) return true

    return viewMeta?.is_field_header_visible ?? true
  })

  const isListViewEnabled = computed(() => showEEFeatures.value)

  const isShowEveryonePersonalViewsEnabled = computed({
    get: () => {
      if (!appInfo.value.ee || !isFeatureEnabled(FEATURE_FLAG.SHOW_EVERYONES_PERSONAL_VIEWS)) {
        return true
      }

      return !!userLocalStorageInfoManager.get(user.value?.id, activeWorkspaceId.value, 'showOtherUserPersonalViews', true)
    },
    set: (value: boolean) => {
      if (!appInfo.value.ee || !isFeatureEnabled(FEATURE_FLAG.SHOW_EVERYONES_PERSONAL_VIEWS)) {
        return
      }

      userLocalStorageInfoManager.set(user.value?.id, activeWorkspaceId.value, 'showOtherUserPersonalViews', value)
    },
  })

  const refreshViewTabTitle = createEventHook<void>()

  const loadViews = async ({
    tableId,
    baseId,
    ignoreLoading,
    force,
  }: { tableId?: string; baseId?: string; ignoreLoading?: boolean; force?: boolean } = {}) => {
    const effectiveBaseId = baseId || activeProjectId.value

    if (!effectiveBaseId) {
      console.error('[loadViews] baseId is required but was not provided')
      return
    }

    tableId = tableId ?? tablesStore.activeTableId

    let response
    if (tableId) {
      // Wait for tables to be loaded if they're not available yet
      await until(() => tablesStore.baseTables.get(effectiveBaseId)?.length).toBeTruthy({ timeout: 10000 })

      const table = tablesStore.baseTables.get(effectiveBaseId)?.find((t) => t.id === tableId)
      if (!table) {
        console.warn('Could not find table:', tableId, 'in base:', effectiveBaseId)
        return
      }

      // Use the table's actual base_id (handles cross-base scenarios)
      const tableBaseId = table.base_id || effectiveBaseId

      const key = getViewsKey(tableBaseId, tableId)

      if (!force && viewsByTable.value.get(key)) {
        viewsByTable.value.set(
          key,
          (viewsByTable.value.get(key) ?? []).sort((a, b) => a.order! - b.order!),
        )
        isViewsLoading.value = false
        return viewsByTable.value.get(key)
      }
      if (!ignoreLoading) isViewsLoading.value = true

      response = (
        await $api.internal.getOperation(activeWorkspaceId.value!, tableBaseId, {
          operation: 'viewList',
          tableId,
        })
      ).list as ViewType[]
      if (response) {
        viewsByTable.value.set(
          key,
          response.sort((a, b) => a.order! - b.order!),
        )
      }

      if (!ignoreLoading) isViewsLoading.value = false
    }

    return response
  }

  const navigateToView = async ({
    view,
    baseId,
    tableId,
    tableTitle,
    hardReload,
    doNotSwitchTab,
  }: {
    view: ViewType
    baseId: string
    tableId: string
    tableTitle?: string
    hardReload?: boolean
    doNotSwitchTab?: boolean
  }) => {
	logger.debug(`>>> Entering navigateToView(view=${view},baseId=${baseId},tableId=${tableId},tableTitle=${tableTitle},hardReload=${hardReload},doNotSwitchTab=${doNotSwitchTab})`);
    const cmdOrCtrl = isMac() ? metaKey.value : control.value

	logger.debug(`navigateToView(view=${view},baseId=${baseId},tableId=${tableId},tableTitle=${tableTitle},hardReload=${hardReload},doNotSwitchTab=${doNotSwitchTab}): cmdOrCtrl → ${cmdOrCtrl}`);
    const routeName = 'index-typeOrId-baseId-index-index-viewId-viewTitle-slugs'
	logger.debug(`navigateToView(view=${view},baseId=${baseId},tableId=${tableId},tableTitle=${tableTitle},hardReload=${hardReload},doNotSwitchTab=${doNotSwitchTab}): routeName → ${routeName}`);

    let baseIdOrBaseId = baseId

    if (['base'].includes(route.value.params.typeOrId as string)) {
      baseIdOrBaseId = route.value.params.baseId as string
    }

    const slugs = doNotSwitchTab ? router.currentRoute.value.params.slugs || [] : []

    if (ncIsArray(slugs)) {
      ;(slugs as string[])[0] = getViewReadableUrlSlug({ tableTitle, viewOrViewTitle: view })
    }

    if (
      router.currentRoute.value.query &&
      router.currentRoute.value.query.page &&
      router.currentRoute.value.query.page === 'fields'
    ) {
      if (cmdOrCtrl) {
        await navigateTo(
          router.resolve({
            name: routeName,
            params: {
              viewTitle: view.id || '',
              viewId: tableId,
              baseId: baseIdOrBaseId,
              slugs,
            },
            query: router.currentRoute.value.query,
          }).href,
          {
            open: navigateToBlankTargetOpenOption,
          },
        )
      } else {
        await router.push({
          name: routeName,
          params: {
            viewTitle: view.id || '',
            viewId: tableId,
            baseId: baseIdOrBaseId,
            slugs,
          },
          query: router.currentRoute.value.query,
        })
      }
    } else {
      if (cmdOrCtrl) {
        await navigateTo(
          router.resolve({
            name: routeName,
            params: {
              viewTitle: view.id || '',
              viewId: tableId,
              baseId: baseIdOrBaseId,
              slugs,
            },
          }).href,
          {
            open: navigateToBlankTargetOpenOption,
          },
        )
      } else {
        await router.push({
          name: routeName,
          params: {
            viewTitle: view.id || '',
            viewId: tableId,
            baseId: baseIdOrBaseId,
            slugs,
          },
        })
      }
    }

    if (!cmdOrCtrl && hardReload) {
	logger.debug(`<<< Exiting navigateToView(view=${view},baseId=${baseId},tableId=${tableId},tableTitle=${tableTitle},hardReload=${hardReload},doNotSwitchTab=${doNotSwitchTab})`);
      await router
        .replace({
          name: routeName,
          query: { reload: 'true' },
          params: {
            viewId: tableId,
            baseId: baseIdOrBaseId,
            viewTitle: view.id || '',
            slugs,
          },
        })
        .then(() => {
          router.replace({
            name: routeName,
            query: {},
            params: {
              viewId: tableId,
              viewTitle: view.id || '',
              baseId: baseIdOrBaseId,
              slugs,
            },
          })
        })
    }
  }

  const createView = async (tableId: string, form: CreateViewForm): Promise<ViewType | null> => {
	logger.debug(`>>> Entering createView(tableId=${tableId},form=${form})`);
    if (!tableId) return null

    try {
      let data: ViewType | null = null

      const commonFields = {
        title: form.title,
        type: form.type,
        description: form.description,
        copy_from_id: form.copy_from_id,
      }

      switch (form.type) {
        case ViewTypes.GRID:
          data = await $api.internal.postOperation(
            activeWorkspaceId.value!,
            openedProject.value!.id!,
            {
              operation: 'gridViewCreate',
              tableId,
            },
            commonFields,
          )
          break
        case ViewTypes.GALLERY:
          data = await $api.internal.postOperation(
            activeWorkspaceId.value!,
            openedProject.value!.id!,
            {
              operation: 'galleryViewCreate',
              tableId,
            },
            {
              ...commonFields,
              fk_cover_image_col_id: form.fk_cover_image_col_id,
            },
          )
          break
        case ViewTypes.FORM:
          data = await $api.internal.postOperation(
            activeWorkspaceId.value!,
            openedProject.value!.id!,
            {
              operation: 'formViewCreate',
              tableId,
            },
            {
              ...commonFields,
              ...getDefaultViewMetas(ViewTypes.FORM),
            },
          )
          break
        case ViewTypes.KANBAN:
          data = await $api.internal.postOperation(
            activeWorkspaceId.value!,
            openedProject.value!.id!,
            {
              operation: 'kanbanViewCreate',
              tableId,
            },
            {
              ...commonFields,
              fk_grp_col_id: form.fk_grp_col_id,
              fk_cover_image_col_id: form.fk_cover_image_col_id,
            },
          )
          break
        case ViewTypes.MAP:
          data = await $api.internal.postOperation(
            activeWorkspaceId.value!,
            openedProject.value!.id!,
            {
              operation: 'mapViewCreate',
              tableId,
            },
            {
              ...commonFields,
              fk_geo_data_col_id: form.fk_geo_data_col_id,
            },
          )
          break
        case ViewTypes.CALENDAR:
          data = await $api.internal.postOperation(
            activeWorkspaceId.value!,
            openedProject.value!.id!,
            {
              operation: 'calendarViewCreate',
              tableId,
            },
            {
              ...commonFields,
              fk_cover_image_col_id: form.fk_cover_image_col_id,
              calendar_range: form.calendar_range.map((range) => ({
                fk_from_column_id: range.fk_from_column_id,
                fk_to_column_id: range.fk_to_column_id,
              })),
            },
          )
          break
        case ViewTypes.LIST:
          data = await $api.internal.postOperation(
            activeWorkspaceId.value!,
            openedProject.value!.id!,
            {
              operation: 'listViewCreate',
              tableId,
            },
            commonFields,
          )
          break
        case ViewTypes.TIMELINE:
          data = await $api.internal.postOperation(
            activeWorkspaceId.value!,
            openedProject.value!.id!,
            {
              operation: 'timelineViewCreate',
              tableId,
            },
            {
              ...commonFields,
              fk_cover_image_col_id: form.fk_cover_image_col_id,
              timeline_range: form.timeline_range.map((range) => ({
                fk_from_column_id: range.fk_from_column_id,
                fk_to_column_id: range.fk_to_column_id,
              })),
            },
          )
          break
        case ViewTypes.GANTT:
          // Gantt sends a `dependency` field alongside the standard view-create
          // payload: a per-view DateDependency rule that the backend persists
          // atomically with the view (fk_gantt_view_id = new view's id).
          // The view-create form (dlg/View/Create.vue) populates `dependency`
          // from the table-level rule if any, else from auto-detected date
          // columns + first self-link. Each Gantt thus owns its own schedule.
          data = await $api.internal.postOperation(
            activeWorkspaceId.value!,
            openedProject.value!.id!,
            {
              operation: 'ganttViewCreate',
              tableId,
            },
            {
              ...commonFields,
              ...(form.dependency ? { dependency: form.dependency } : {}),
            },
          )
          break
      }

      if (data) {
        // Mark fresh Gantt views for first-time setup — the Configure dialog
        // will auto-open when the new view mounts, so users can review/edit
        // the auto-picked dependency fields before they're locked in.
        // Duplicates skip the wizard: the source's rule is cloned by the
        // backend (View.ts GANTT case), so the duplicate lands already
        // configured.
        if (form.type === ViewTypes.GANTT && data.id && !form.copy_from_id) {
          useGanttSetupDialog().enqueue(data.id)
        }

        // Get the base_id for the table
        const table = tablesStore.baseTables.get(activeProjectId.value!)?.find((t) => t.id === tableId)
        if (!table?.base_id) {
          console.warn('Could not find base_id for table:', tableId)
          return null
        }

        const key = getViewsKey(table.base_id, tableId)

        // Add the new view to the store
        const tableViews = viewsByTable.value.get(key) || []

        // Get the first collaborative grid view before
        const oldFirstCollabGridView = getFirstNonPersonalView(tableViews, {
          includeViewType: ViewTypes.GRID,
        })

        viewsByTable.value.set(key, [...tableViews, data])

        // Get the new first collaborative grid view after adding
        const newFirstCollabGridView = getFirstNonPersonalView([...tableViews, data], {
          includeViewType: ViewTypes.GRID,
        })

        // If the first collaborative grid view changed, trigger getMeta
        if (newFirstCollabGridView?.id !== oldFirstCollabGridView?.id && tableId) {
          await getMeta(table.base_id, tableId, true)
        }

        // Refresh command palette
        refreshCommandPalette()

        // Telemetry event
        $e(form.copy_from_id ? 'a:view:duplicate' : 'a:view:create', { view: data.type })

        return data
      }

      return null
    } catch (e: any) {
      console.error(e)
      message.error(await extractSdkResponseErrorMsg(e))
	logger.debug(`<<< Exiting createView(tableId=${tableId},form=${form})`);
      throw e
    }
  }

  const duplicateView = async (view: ViewType): Promise<ViewType | null> => {
	logger.debug(`>>> Entering duplicateView(view=${view})`);
    if (!view?.id || !view?.base_id) return null

    const key = getViewsKey(view.base_id, view.fk_model_id)
    const views = viewsByTable.value.get(key) || []
	logger.warn(`duplicateView(view=${view}): key → ${key}`);
	logger.debug(`duplicateView(view=${view}): views → ${views}`);
    const uniqueTitle = generateUniqueTitle(`${view.title} copy`, views, 'title', '_', true)

	logger.debug(`duplicateView(view=${view}): uniqueTitle → ${uniqueTitle}`);
    const getViewSpecificProps = (sourceView: ViewType) => {
	logger.debug(`>>> Entering getViewSpecificProps(sourceView=${sourceView})`);
      const baseProps = {
        fk_grp_col_id: null,
        fk_geo_data_col_id: null,
        fk_cover_image_col_id: null,
        calendar_range: [] as Array<{
          fk_from_column_id: string
          fk_to_column_id: string | null
        }>,
      }

      switch (sourceView.type) {
        case ViewTypes.GALLERY:
          return {
            ...baseProps,
            fk_cover_image_col_id: (sourceView.view as GalleryType)?.fk_cover_image_col_id || null,
          }
        case ViewTypes.KANBAN:
          return {
            ...baseProps,
            fk_cover_image_col_id: (sourceView.view as KanbanType)?.fk_cover_image_col_id || null,
            fk_grp_col_id: (sourceView.view as KanbanType)?.fk_grp_col_id || null,
          }
        case ViewTypes.MAP:
          return {
            ...baseProps,
            fk_geo_data_col_id: (sourceView.view as MapType)?.fk_geo_data_col_id || null,
          }
        case ViewTypes.CALENDAR:
          return {
            ...baseProps,
            calendar_range:
              (sourceView.view as CalendarType)?.calendar_range?.map((range) => ({
                fk_from_column_id: range.fk_from_column_id as string,
                fk_to_column_id: range.fk_to_column_id as string,
              })) || [],
          }
        case ViewTypes.TIMELINE:
          return {
            ...baseProps,
            timeline_range:
              (sourceView.view as TimelineType)?.timeline_range?.map((range) => ({
                fk_from_column_id: range.fk_from_column_id as string,
                fk_to_column_id: range.fk_to_column_id as string,
              })) || [],
          }
        case ViewTypes.GANTT:
          // Gantt duplicates don't need to carry per-view range props — the
          // new view inherits the table-level DateDependency automatically.
          return baseProps
        default:
	logger.debug(`<<< Exiting getViewSpecificProps(sourceView=${sourceView})`);
          return baseProps
      }
    }

    const viewSpecificProps = getViewSpecificProps(view)

	logger.debug(`duplicateView(view=${view}): viewSpecificProps → ${viewSpecificProps}`);
    // Carry the full source meta across — previously only rowColoringInfo
    // was extracted, which silently dropped the view icon (meta.icon),
    // initial-view setting, expanded-record mode, and any other
    // view-meta knobs the user had configured. Parse once and forward
    // the whole object; the backend uses it as-is.
    const sourceMeta = parseProp(view.meta) ?? {}
	logger.debug(`duplicateView(view=${view}): sourceMeta → ${sourceMeta}`);
    const duplicateForm: CreateViewForm = {
      title: uniqueTitle,
      type: view.type,
      description: view.description || '',
      copy_from_id: view.id!,
      row_coloring_mode: view.row_coloring_mode!,
      meta: Object.keys(sourceMeta).length ? sourceMeta : undefined,
      ...viewSpecificProps,
    }

	logger.debug(`<<< Exiting duplicateView(view=${view})`);
    return await createView(view.fk_model_id, duplicateForm)
  }

  const deleteView = async (view: ViewType) => {
	logger.debug(`>>> Entering deleteView(view=${view})`);
    if (!view?.id || !view?.base_id) return

    const activeViewId = activeView.value?.id

    try {
      await $api.internal.postOperation(
        activeWorkspaceId.value!,
        openedProject.value!.id!,
        {
          operation: 'viewDelete',
          viewId: view.id,
        },
        {},
      )

      const key = getViewsKey(view.base_id, view.fk_model_id)

      // Remove view from the viewsByTable map
      const tableViews = viewsByTable.value.get(key) || []
	logger.debug(`deleteView(view=${view}): tableViews → ${tableViews}`);

      // Get the first collaborative grid view before delete
      const oldFirstCollabGridView = getFirstNonPersonalView(tableViews, {
        includeViewType: ViewTypes.GRID,
      })

      const updatedViews = tableViews.filter((v) => v.id !== view.id)
      viewsByTable.value.set(key, updatedViews)

	logger.debug(`deleteView(view=${view}): updatedViews → ${updatedViews}`);
      // Get the new first collaborative grid view after delete
      const newFirstCollabGridView = getFirstNonPersonalView(updatedViews, {
        includeViewType: ViewTypes.GRID,
      })

      // If the first collaborative grid view changed after deletion, trigger getMeta
      if (newFirstCollabGridView?.id !== oldFirstCollabGridView?.id && view.fk_model_id) {
        await getMeta(view.base_id, view.fk_model_id, true)
      }

      // Remove from recent views
      removeFromRecentViews({
        viewId: view.id,
        tableId: view.fk_model_id,
        baseId: view.base_id,
      })

      // Refresh command palette
      refreshCommandPalette()

      // Telemetry event
      $e('a:view:delete', { view: view.type })

      // If we deleted the active view, navigate to default or first view
      if (activeViewId === view.id) {
        const key = getViewsKey(view.base_id, view.fk_model_id)
        const remainingViews = viewsByTable.value.get(key) || []
		logger.warn(`deleteView(view=${view}): key → ${key}`);
		logger.debug(`deleteView(view=${view}): remainingViews → ${remainingViews}`);
        // TODO: use getFirstNonPersonalView(remainingViews, { includeViewType: ViewTypes.GRID }) so we don't default to a personal or non-grid view
        const defaultView = remainingViews[0]

        if (defaultView && activeTable.value) {
          await navigateToView({
            view: defaultView,
            baseId: activeTable.value.base_id!,
            tableId: view.fk_model_id,
          })
        } else {
          ncNavigateTo({
            workspaceId: activeWorkspaceId.value,
            baseId: view.base_id,
          })
        }
      }

      return true
    } catch (e: any) {
      console.error(e)
      message.error(await extractSdkResponseErrorMsg(e))
	logger.debug(`<<< Exiting deleteView(view=${view})`);
      throw e
    }
  }

  const updateView = async (
    viewId: string,
    updates: Partial<ViewType>,
    extra?: {
      is_default_view?: boolean
    },
  ): Promise<ViewType | null> => {
    try {
      const updatedView = await $api.internal.postOperation(
        activeWorkspaceId.value!,
        openedProject.value!.id!,
        {
          operation: 'viewUpdate',
          viewId,
        },
        updates,
      )

      // Find the table and update the view in the store
      const tableId = activeView.value?.fk_model_id
      const baseId = activeView.value?.base_id
      if (tableId && baseId) {
        const key = getViewsKey(baseId, tableId)
        const tableViews = viewsByTable.value.get(key) || []
		logger.warn(`updateView(viewId=${viewId},updates=${updates},extra=${extra}): key → ${key}`);
		logger.debug(`updateView(viewId=${viewId},updates=${updates},extra=${extra}): tableViews → ${tableViews}`);
        const viewIndex = tableViews.findIndex((v) => v.id === viewId)

		logger.debug(`updateView(viewId=${viewId},updates=${updates},extra=${extra}): viewIndex → ${viewIndex}`);
        if (viewIndex !== -1) {
          if (extra?.is_default_view && tableId) {
            await getMeta(baseId, tableId, true)
          }

          // Replace with the response from API
          tableViews[viewIndex] = updatedView
          viewsByTable.value.set(key, [...tableViews])

          // Update recent views if title changed
          if (updatedView.title) {
            allRecentViews.value = allRecentViews.value.map((rv) => {
              if (rv.viewId === viewId && rv.tableID === tableId) {
                rv.viewName = updatedView.title
              }
              return rv
            })
          }

          refreshCommandPalette()

          return updatedView
        }
      }

      return updatedView
    } catch (e: any) {
      console.error(e)
      throw e
    }
  }

  const updateViewMeta = async (
    viewId: string,
    viewType: ViewTypes,
    updates: Record<string, any>,
    args?: {
      skipNetworkCall?: boolean
    },
  ): Promise<ViewType | null> => {
    try {
      let updatedView

      if (!args?.skipNetworkCall) {
        switch (viewType) {
          case ViewTypes.GRID:
            updatedView = await $api.internal.postOperation(
              activeView.value!.fk_workspace_id!,
              activeView.value!.base_id!,
              { operation: 'gridViewUpdate', viewId },
              updates,
            )
            break
          case ViewTypes.GALLERY:
            updatedView = await $api.internal.postOperation(
              activeView.value!.fk_workspace_id!,
              activeView.value!.base_id!,
              { operation: 'galleryViewUpdate', viewId },
              updates,
            )
            break
          case ViewTypes.KANBAN:
            updatedView = await $api.internal.postOperation(
              activeView.value!.fk_workspace_id!,
              activeView.value!.base_id!,
              { operation: 'kanbanViewUpdate', viewId },
              updates,
            )
            break
          case ViewTypes.MAP:
            updatedView = await $api.internal.postOperation(
              activeView.value!.fk_workspace_id!,
              activeView.value!.base_id!,
              { operation: 'mapViewUpdate', viewId },
              updates,
            )
            break
          case ViewTypes.CALENDAR:
            updatedView = await $api.internal.postOperation(
              activeView.value!.fk_workspace_id!,
              activeView.value!.base_id!,
              { operation: 'calendarViewUpdate', viewId },
              updates,
            )
            break
          case ViewTypes.TIMELINE:
            updatedView = await $api.internal.postOperation(
              activeView.value!.fk_workspace_id!,
              activeView.value!.base_id!,
              { operation: 'timelineViewUpdate', viewId },
              updates,
            )
            break
          case ViewTypes.GANTT:
            updatedView = await $api.internal.postOperation(
              activeView.value!.fk_workspace_id!,
              activeView.value!.base_id!,
              { operation: 'ganttViewUpdate', viewId },
              updates,
            )
            break
          case ViewTypes.FORM:
            updatedView = await $api.internal.postOperation(
              activeView.value!.fk_workspace_id!,
              activeView.value!.base_id!,
              { operation: 'formViewUpdate', viewId },
              updates,
            )
            break
          case ViewTypes.LIST:
            updatedView = await $api.internal.postOperation(
              activeView.value!.fk_workspace_id!,
              activeView.value!.base_id!,
              { operation: 'listViewUpdate', viewId },
              updates,
            )
            break
          default:
            throw new Error(`Unsupported view type for meta update: ${viewType}`)
        }
      } else {
        updatedView = {
          ...activeView.value,
          view: {
            ...(activeView.value || {}).view,
            ...updates,
          },
        }
      }

      // Find the table and update the view in the store
      const tableId = activeView.value?.fk_model_id
      const baseId = activeView.value?.base_id
      if (tableId && baseId) {
        const key = getViewsKey(baseId, tableId)
        const tableViews = viewsByTable.value.get(key) || []
		logger.warn(`updateViewMeta(viewId=${viewId},viewType=${viewType},updates=${updates},args=${args}): key → ${key}`);
		logger.debug(`updateViewMeta(viewId=${viewId},viewType=${viewType},updates=${updates},args=${args}): tableViews → ${tableViews}`);
        const viewIndex = tableViews.findIndex((v) => v.id === viewId)

		logger.debug(`updateViewMeta(viewId=${viewId},viewType=${viewType},updates=${updates},args=${args}): viewIndex → ${viewIndex}`);
        if (viewIndex !== -1) {
          tableViews[viewIndex] = updatedView
          viewsByTable.value.set(key, [...tableViews])
        }
      }

      if (isPublic.value) {
        sharedView.value = {
          ...sharedView.value,
          view: {
            ...(sharedView.value?.view || {}),
            ...updates,
          },
        }
      }

      refreshCommandPalette()

      return updatedView
    } catch (e: any) {
      console.error(e)
      throw e
    }
  }

  const onViewsTabChange = (page: ViewPageType) => {
	logger.debug(`>>> Entering onViewsTabChange(page=${page})`);
    router.push({
      name: 'index-typeOrId-baseId-index-index-viewId-viewTitle-slugs',
      params: {
        typeOrId: route.value.params.typeOrId,
        baseId: route.value.params.baseId,
        viewId: route.value.params.viewId,
        viewTitle: activeViewTitleOrId.value,
        slugs: [activeViewReadableUrlSlug.value, ...(page !== 'view' ? [page] : [])],
      },
    })
	logger.debug(`<<< Exiting onViewsTabChange(page=${page})`);
  }

  const changeView = async ({ viewId, tableId, baseId }: { viewId: string | null; tableId: string; baseId: string }) => {
	logger.debug(`>>> Entering changeView(viewId=${viewId},tableId=${tableId},baseId=${baseId})`);
    const routeName = 'index-typeOrId-baseId-index-index-viewId-viewTitle'
    await router.push({ name: routeName, params: { viewTitle: viewId || '', viewId: tableId, baseId } })
	logger.debug(`changeView(viewId=${viewId},tableId=${tableId},baseId=${baseId}): routeName → ${routeName}`);
  }

  function removeFromRecentViews({ viewId, tableId, baseId }: { viewId?: string | undefined; tableId: string; baseId?: string }) {
	logger.debug(`>>> Entering removeFromRecentViews(viewId=${viewId},tableId=${tableId},baseId=${baseId})`);
    if (baseId && !viewId && !tableId) {
      allRecentViews.value = allRecentViews.value.filter((f) => f.baseId !== baseId)
    } else if (baseId && tableId && !viewId) {
      allRecentViews.value = allRecentViews.value.filter((f) => f.baseId !== baseId || f.tableID !== tableId)
    } else if (tableId && viewId) {
      allRecentViews.value = allRecentViews.value.filter((f) => f.viewId !== viewId || f.tableID !== tableId)
    }
	logger.debug(`<<< Exiting removeFromRecentViews(viewId=${viewId},tableId=${tableId},baseId=${baseId})`);
  }

  const updateTabTitle = () => {
	logger.debug('>>> Entering updateTabTitle()');
    if (!activeView.value || !activeView.value.base_id) {
      if (openedProject.value?.title) {
        useTitle(openedProject.value?.title)
      }
      return
    }

    const tableName = tablesStore.baseTables
      .get(activeView.value.base_id)
      ?.find((t) => t.id === activeView.value.fk_model_id)?.title

    const baseName = bases.basesList.find((p) => p.id === activeView.value.base_id)?.title

    useTitle(
      getFormattedViewTabTitle({
        viewName: activeView.value.title,
        tableName: tableName || '',
        baseName: baseName || '',
        isSharedView: !!sharedView.value?.id,
      }),
    )
	logger.debug('<<< Exiting updateTabTitle()');
  }

  const updateViewCoverImageColumnId = ({
    columnIds,
    metaId,
    baseId,
  }: {
    columnIds: Set<string>
    metaId: string
    baseId: string
  }) => {
	logger.debug(`>>> Entering updateViewCoverImageColumnId(columnIds=${columnIds},metaId=${metaId},baseId=${baseId})`);
    const key = getViewsKey(baseId, metaId)
    if (!viewsByTable.value.get(key)) return
	logger.warn(`updateViewCoverImageColumnId(columnIds=${columnIds},metaId=${metaId},baseId=${baseId}): key → ${key}`);

    let isColumnUsedAsCoverImage = false

    for (const view of viewsByTable.value.get(key) || []) {
      if (
        [_ViewTypes.GALLERY, _ViewTypes.KANBAN].includes(view.type) &&
        view.view?.fk_cover_image_col_id &&
        columnIds.has(view.view?.fk_cover_image_col_id)
      ) {
        isColumnUsedAsCoverImage = true
        break
      }
    }

    if (!isColumnUsedAsCoverImage) return

    viewsByTable.value.set(
      key,
      (viewsByTable.value.get(key) || [])
        .map((view) => {
          if (
            [_ViewTypes.GALLERY, _ViewTypes.KANBAN].includes(view.type) &&
            view.view?.fk_cover_image_col_id &&
            columnIds.has(view.view?.fk_cover_image_col_id)
          ) {
            view.view.fk_cover_image_col_id = null
			logger.debug(`<<< Exiting updateViewCoverImageColumnId(columnIds=${columnIds},metaId=${metaId},baseId=${baseId})`);
          }
          return view
        })
        .sort((a, b) => a.order! - b.order!),
    )
  }

  const setCurrentViewExpandedFormMode = async (viewId: string, mode: 'field' | 'attachment', columnId?: string) => {
	logger.debug(`>>> Entering setCurrentViewExpandedFormMode(viewId=${viewId},mode=${mode},columnId=${columnId})`);
    /**
     * Update value only if it is EeUI and active view
     */
    if (!isEeUI || !viewId || activeView.value?.id !== viewId) return

    try {
      if (isUIAllowed('viewCreateOrEdit')) {
        await updateView(viewId, {
          expanded_record_mode: mode,
          attachment_mode_column_id: columnId,
        })
      }
    } catch (e: any) {
      console.error(e)
      message.error(await extractSdkResponseErrorMsg(e))
	logger.debug(`<<< Exiting setCurrentViewExpandedFormMode(viewId=${viewId},mode=${mode},columnId=${columnId})`);
    }
  }

  const setCurrentViewExpandedFormAttachmentColumn = async (viewId: string, columnId: string) => {
	logger.debug(`>>> Entering setCurrentViewExpandedFormAttachmentColumn(viewId=${viewId},columnId=${columnId})`);
    /**
     * Update value only if it is EeUI and active view
     */
    if (!isEeUI || !viewId || activeView.value?.id !== viewId) return

    try {
      if (isUIAllowed('viewCreateOrEdit')) {
        await updateView(viewId, {
          attachment_mode_column_id: columnId,
        })
      }

      Object.assign(activeView.value, { attachment_mode_column_id: columnId })
    } catch (e: any) {
      console.error(e)
      message.error(await extractSdkResponseErrorMsg(e))
	logger.debug(`<<< Exiting setCurrentViewExpandedFormAttachmentColumn(viewId=${viewId},columnId=${columnId})`);
    }
  }

  const onOpenViewCreateModal = ({
    title = '',
    type,
    copyViewId,
    groupingFieldColumnId,
    calendarRange,
    coverImageColumnId,
    baseId,
    tableId,
    sourceId,
  }: {
    title?: string
    type: ViewTypes | 'AI'
    copyViewId?: string
    groupingFieldColumnId?: string
    calendarRange?: Array<{
      fk_from_column_id: string
      fk_to_column_id: string | null
    }>
    coverImageColumnId?: string
    baseId: string
    tableId: string
    sourceId?: string
  }) => {
	logger.debug('>>> Entering onOpenViewCreateModal()');
    if (!baseId || !tableId) return

    const isDlgOpen = ref(true)

    const { close } = useDialog(DlgViewCreate, {
      'modelValue': isDlgOpen,
      title,
      type,
      'tableId': tableId,
      'selectedViewId': copyViewId,
      calendarRange,
      groupingFieldColumnId,
      coverImageColumnId,
      'onUpdate:modelValue': closeDialog,
      'baseId': baseId,
      'sourceId': sourceId,
      'onCreated': async (view?: ViewType) => {
        closeDialog()

		logger.debug(`onOpenViewCreateModal(): isDlgOpen → ${isDlgOpen}`);
        refreshCommandPalette()

        if (view) {
          navigateToView({
            view,
            tableId,
            baseId,
            doNotSwitchTab: true,
          })
        }

        $e('a:view:create', { view: view?.type || type })
      },
    })

	logger.debug('<<< Exiting onOpenViewCreateModal()');
    function closeDialog() {
	logger.debug('>>> Entering closeDialog()');
      isDlgOpen.value = false

      close(1000)
	logger.debug('<<< Exiting closeDialog()');
    }
  }

  const isUserViewOwner = (view?: ViewType, _user: User | null = user.value) => {
	logger.debug(`>>> Entering isUserViewOwner(view=${view},_user=${_user})`);
    if (!view || !_user) return false

	logger.debug(`<<< Exiting isUserViewOwner(view=${view},_user=${_user})`);
    return (
      view?.owned_by === _user?.id ||
      !!(view?.created_by && view.created_by === _user?.id) ||
      !!(!view?.owned_by && (_user?.base_roles?.[ProjectRoles.OWNER] || _user?.workspace_roles?.[WorkspaceUserRoles.OWNER]))
    )
  }

  const getCopyViewConfigBtnAccessStatus = (view: ViewType, from: 'view-action-menu' | 'toolbar' = 'view-action-menu') => {
	logger.debug(`>>> Entering getCopyViewConfigBtnAccessStatus(view=${view},from=${from})`);
    const result = {
      isDisabled: false,
      tooltip: '',
      isVisible: isUIAllowed('viewCreateOrEdit') && showEEFeatures.value,
    }

	logger.debug(`getCopyViewConfigBtnAccessStatus(view=${view},from=${from}): result → ${result}`);
    if (!view) return result

    if (view?.lock_type === LockType.Personal && !isUserViewOwner(view)) {
      result.isDisabled = true
	logger.debug(`getCopyViewConfigBtnAccessStatus(view=${view},from=${from}): result.isDisabled → ${result.isDisabled}`);
      result.tooltip = t('tooltip.onlyViewOwnerCanCopyViewConfig')

      if (from === 'toolbar') {
        result.isVisible = false
		logger.debug(`getCopyViewConfigBtnAccessStatus(view=${view},from=${from}): result.isVisible → ${result.isVisible}`);
      }
    } else if (view?.lock_type === LockType.Locked) {
      result.isDisabled = true
      result.tooltip = t('msg.info.disabledAsViewLocked')

      if (from === 'toolbar') {
        result.isVisible = false
      }
    } else if (view.base_id) {
      const key = getViewsKey(view.base_id, view.fk_model_id)
      if ((viewsByTable.value.get(key) || []).length < 2) {
	logger.warn(`getCopyViewConfigBtnAccessStatus(view=${view},from=${from}): key → ${key}`);
        result.isDisabled = true
        result.tooltip = t('tooltip.youNeedAtLeastOneExistingViewToCopyConfigurations')

        if (from === 'toolbar') {
          result.isVisible = false
        }
      }
    }

	logger.debug(`<<< Exiting getCopyViewConfigBtnAccessStatus(view=${view},from=${from})`);
    return result
  }

  const onOpenCopyViewConfigFromAnotherViewModal = ({
    defaultOptions,
    destView = activeView.value,
    onCopy = (_: ViewSettingOverrideOptions[]) => undefined,
  }: {
    defaultOptions?: ViewSettingOverrideOptions[]
    destView?: ViewType
    onCopy?: (selectedCopyViewConfigTypes: ViewSettingOverrideOptions[]) => void
  } = {}) => {
	logger.debug(`>>> Entering onOpenCopyViewConfigFromAnotherViewModal(defaultOptions=${defaultOptions},destView=${destView})`);
    if (!destView || !isEeUI || !isUIAllowed('viewCreateOrEdit')) return

    // If destination view is locked or if personal and user is not the owner or if table has only one view then return
    if (getCopyViewConfigBtnAccessStatus(destView).isDisabled) {
      return
    }

    const isOpen = ref(true)

    const { close } = useDialog(DlgViewCopyViewConfigFromAnotherView, {
      'modelValue': isOpen,
      'onUpdate:modelValue': closeDialog,
      'destView': destView,
      'defaultSelectedCopyViewConfigTypes': defaultOptions,
      'onCopy': onCopy,
    })

	logger.debug(`onOpenCopyViewConfigFromAnotherViewModal(defaultOptions=${defaultOptions},destView=${destView}): isOpen → ${isOpen}`);
    function closeDialog() {
      isOpen.value = false
      close(1000)
    }
	logger.debug(`<<< Exiting onOpenCopyViewConfigFromAnotherViewModal(defaultOptions=${defaultOptions},destView=${destView})`);
  }

  const copyViewConfigurationFromAnotherView = async (
    destView: ViewType,
    sourceViewId: string,
    settingToOverride: ViewSettingOverrideOptions[],
  ) => {
	logger.debug(`>>> Entering copyViewConfigurationFromAnotherView(destView=${destView},sourceViewId=${sourceViewId},settingToOverride=${settingToOverride})`);
    if (!sourceViewId || settingToOverride.length === 0 || !destView) {
      return
    }

    try {
      const res = await $api.internal.postOperation(
        activeWorkspaceId.value!,
        destView.base_id!,
        {
          operation: 'viewSettingOverride',
        },
        {
          destinationViewId: destView.id!,
          sourceViewId,
          settingToOverride,
        },
      )

      const defaultView = getFirstNonPersonalView(views.value, {
        includeViewType: ViewTypes.GRID,
      })

      if (
        defaultView?.id === destView.id &&
        [ViewSettingOverrideOptions.FIELD_ORDER, ViewSettingOverrideOptions.FIELD_VISIBILITY].some((type) =>
          settingToOverride.includes(type),
        )
      ) {
        // default view col order and visibility is stored in column meta so we have to load it again
        await getMeta(destView.base_id!, destView.fk_model_id!, true)
      }

      if (res?.view && destView.fk_model_id && destView.base_id) {
        const key = getViewsKey(destView.base_id, destView.fk_model_id)
        const tableViews = viewsByTable.value.get(key) || []
		logger.warn(`copyViewConfigurationFromAnotherView(destView=${destView},sourceViewId=${sourceViewId},settingToOverride=${settingToOverride}): key → ${key}`);
		logger.debug(`copyViewConfigurationFromAnotherView(destView=${destView},sourceViewId=${sourceViewId},settingToOverride=${settingToOverride}): tableViews → ${tableViews}`);
        const viewIndex = tableViews.findIndex((v) => v.id === destView.id)

		logger.debug(`copyViewConfigurationFromAnotherView(destView=${destView},sourceViewId=${sourceViewId},settingToOverride=${settingToOverride}): viewIndex → ${viewIndex}`);
        if (viewIndex !== -1) {
          // Replace with the response from API
          tableViews[viewIndex] = res.view
          viewsByTable.value.set(key, [...tableViews])

          refreshCommandPalette()
        }
      }

      // Reload view meta as well as data if the destination view is the active view
      if (destView.id === activeView.value?.id) {
        $eventBus.smartsheetStoreEventBus.emit(SmartsheetStoreEvents.COPIED_VIEW_CONFIG, {
          viewId: destView.id,
          copiedOptions: settingToOverride,
        })

        $eventBus.smartsheetStoreEventBus.emit(SmartsheetStoreEvents.FIELD_RELOAD, {
          callback: () => {
            // Load data after fields reload
            forcedNextTick(() => {
              $eventBus.smartsheetStoreEventBus.emit(SmartsheetStoreEvents.DATA_RELOAD)
            })
          },
        })
      }

      message.toast(t('objects.copyViewConfig.viewConfigurationCopied'))

	logger.debug(`<<< Exiting copyViewConfigurationFromAnotherView(destView=${destView},sourceViewId=${sourceViewId},settingToOverride=${settingToOverride})`);
      return true
    } catch (e: any) {
      console.error(e)
      const errorInfo = await extractSdkResponseErrorMsgv2(e)

	logger.debug(`copyViewConfigurationFromAnotherView(destView=${destView},sourceViewId=${sourceViewId},settingToOverride=${settingToOverride}): errorInfo → ${errorInfo}`);
      if (errorInfo.error === NcErrorType.ERR_FEATURE_NOT_SUPPORTED) {
        message.error(errorInfo.message)
      } else {
        message.error(t('objects.copyViewConfig.errorOccuredWhileCopyingViewConfiguration'), undefined, {
          copyText: errorInfo.message,
        })
      }
    }
  }

  function getViewReadableUrlSlug({ tableTitle, viewOrViewTitle }: { tableTitle?: string; viewOrViewTitle: ViewType | string }) {
	logger.debug(`>>> Entering getViewReadableUrlSlug(tableTitle=${tableTitle},viewOrViewTitle=${viewOrViewTitle})`);
    const viewTitle = ncIsObject(viewOrViewTitle) ? viewOrViewTitle.title : viewOrViewTitle

	logger.debug(`getViewReadableUrlSlug(tableTitle=${tableTitle},viewOrViewTitle=${viewOrViewTitle}): viewTitle → ${viewTitle}`);
	logger.debug(`<<< Exiting getViewReadableUrlSlug(tableTitle=${tableTitle},viewOrViewTitle=${viewOrViewTitle})`);
    return toReadableUrlSlug([tableTitle, viewTitle])
  }

  /**
   * Returns true when converting/deleting `excludeViewId` would leave the table
   * with zero collaborative (or locked) grid views. Used by the view action
   * menu to block the last-collab-grid guardrail.
   *
   * Previous implementation used `grids.length === 1` which fired whenever
   * the table had exactly one non-personal grid regardless of whether that
   * grid was the view being edited — so it also blocked actions on unrelated
   * views (including personal views that weren't changing anything). The
   * correct semantic is "after removing this view, is there any non-personal
   * grid left?", which is what the explicit self-exclusion below encodes.
   */
  async function hasOnlyOneGridViewInTable(tableId: string, excludeViewId?: string) {
	logger.debug(`>>> Entering hasOnlyOneGridViewInTable(tableId=${tableId},excludeViewId=${excludeViewId})`);
    await loadViews({
      tableId,
    })

    // Find the key in viewsByTable that matches this tableId
    let key: string | undefined
    for (const [k] of viewsByTable.value) {
      if (k.endsWith(`:${tableId}`)) {
        key = k
        break
      }
    }

    if (!key) return false

    const grids = viewsByTable.value
      .get(key)
      ?.filter((v) => v.id !== excludeViewId && v.type === ViewTypes.GRID && v.lock_type !== LockType.Personal)
	logger.debug(`<<< Exiting hasOnlyOneGridViewInTable(tableId=${tableId},excludeViewId=${excludeViewId})`);
    return (grids?.length ?? 0) === 0
  }

  watch(
    [() => tablesStore.activeTableId, () => activeProjectId.value],
    async ([newId, newProjectId], [oldId, oldProjectId]) => {
      if (isPublic.value) {
        isViewsLoading.value = false
        return
      }

      if (!newId || !newProjectId) return

      if (newId === oldId && newProjectId === oldProjectId) return

      isViewDataLoading.value = true

      try {
        if (tablesStore.activeTable) tablesStore.activeTable.isViewsLoading = true

        await loadViews()
      } catch (e) {
        console.error(e)
      } finally {
        if (tablesStore.activeTable) tablesStore.activeTable.isViewsLoading = false
      }
    },
    { immediate: true },
  )

  watch(activeView, (view) => {
    if (!view) return
    if (!view.base_id) return

    const tableName = tablesStore.baseTables.get(view.base_id)?.find((t) => t.id === view.fk_model_id)?.title

    const base = bases.basesList.find((p) => p.id === view.base_id)
    allRecentViews.value = [
      {
        viewId: view.id,
        baseId: view.base_id as string,
        tableID: view.fk_model_id,
        viewName: view.title,
        viewType: view.type,
        workspaceId: activeWorkspaceId.value,
        tableName: tableName as string,
        baseName: base?.title as string,
        managed_app_master: base?.managed_app_master,
        managed_app_id: base?.managed_app_id,
        iconColor: parseProp(base?.meta).iconColor,
      },
      ...allRecentViews.value.filter((f) => f.viewId !== view.id || f.tableID !== view.fk_model_id),
    ]
  })

  watch(
    () => [activeView.value?.title, activeView.value?.id],
    () => {
      updateTabTitle()
    },
    {
      flush: 'post',
    },
  )

  /**
   * Keeps the browser URL slug in sync with the view's readable slug.
   * Triggers only when:
   * - The current browser URL slug is missing, OR
   * - The browser URL slug does not match the view's readable slug.
   */
  watch(
    [activeViewReadableUrlSlug, activeViewUrlSlug],
    ([newactiveViewReadableUrlSlug, newActiveViewUrlSlug]) => {
      if (!newactiveViewReadableUrlSlug) return

      // Decode both sides before comparing to avoid encoded vs decoded mismatch
      // (Nuxt auto-decodes route params, but toReadableUrlSlug encodes them)
      try {
        if (decodeURIComponent(newActiveViewUrlSlug) === decodeURIComponent(newactiveViewReadableUrlSlug)) return
      } catch {
        if (newActiveViewUrlSlug === newactiveViewReadableUrlSlug) return
      }

      const slugs = (route.value.params.slugs as string[]) || []

      const newSlug = [newactiveViewReadableUrlSlug]

      if (slugs.length > 1) {
        newSlug.push(...slugs.slice(1))
      }

      router.replace({
        name: 'index-typeOrId-baseId-index-index-viewId-viewTitle-slugs',
        params: {
          ...route.value.params,
          viewTitle: route.value.params.viewTitle || activeView.value?.id,
          slugs: newSlug,
        },
        query: route.value.query,
        force: true,
      })
    },
    {
      immediate: true,
      flush: 'post',
    },
  )

  refreshViewTabTitle.on(() => {
    updateTabTitle()
  })

  return {
    // State
    isLockedView,
    isViewsLoading,
    isViewDataLoading,
    isPaginationLoading,
    recentViews,
    allRecentViews,
    views,
    activeView,
    openedViewsTab,
    viewsByTable,
    activeViewTitleOrId,
    activeSorts,
    activeNestedFilters,
    isActiveViewLocked,
    preFillFormSearchParams,
    lastOpenedViewId,
    activeViewRowColorInfo,
    sharedView,
    isPublic,
    isActiveViewFieldHeaderVisible,

    // Methods
    createView,
    updateView,
    updateViewMeta,
    deleteView,
    loadViews,
    onViewsTabChange,
    navigateToView,
    changeView,
    hasOnlyOneGridViewInTable,
    removeFromRecentViews,
    refreshViewTabTitle: refreshViewTabTitle.trigger,
    updateViewCoverImageColumnId,
    duplicateView,
    setCurrentViewExpandedFormMode,
    setCurrentViewExpandedFormAttachmentColumn,
    onOpenViewCreateModal,
    getViewReadableUrlSlug,
    onOpenCopyViewConfigFromAnotherViewModal,
    copyViewConfigurationFromAnotherView,
    isUserViewOwner,
    getCopyViewConfigBtnAccessStatus,
    isShowEveryonePersonalViewsEnabled,
    isListViewEnabled,
    blockListView,
    showUpgradeToUseListView,
  }
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useViewsStore as any, import.meta.hot))
}
