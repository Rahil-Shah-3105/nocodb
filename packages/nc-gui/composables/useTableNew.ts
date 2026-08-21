import type { ColumnType, LinkToAnotherRecordType, TableType } from 'nocodb-sdk'
import { UITypes, getFirstNonPersonalView, isSystemColumn } from 'nocodb-sdk'
import type { SidebarTableNode } from '~/lib/types'
const logger = NcDebug.initLogger()
import { generateUniqueTitle as generateTitle } from '#imports'

export function useTableNew(param: {
  onTableCreate?: (tableMeta: TableType) => void
  baseId: string
  sourceId?: Ref<string | undefined>
}) {
  const table = reactive<{ title: string; table_name: string; description?: string; columns: string[]; is_hybrid: boolean }>({
    title: '',
    table_name: '',
    description: '',
    columns: SYSTEM_COLUMNS,
    is_hybrid: true,
  })

  const { t } = useI18n()

  const { $e, $api } = useNuxtApp()

  const { getMeta, removeMeta } = useMetas()

  const { refreshCommandPalette } = useCommandPalette()

  const router = useRouter()

  const route = router.currentRoute

  const basesStore = useBases()

  const { bases } = storeToRefs(basesStore)
  const { baseTables } = storeToRefs(useTablesStore())

  const { loadProjectTables } = useTablesStore()

  const { loadTables, baseUrl, isXcdbBase } = useBase()

  const { loadViews, getViewReadableUrlSlug } = useViewsStore()

  const { openedViewsTab, viewsByTable } = storeToRefs(useViewsStore())

  const workspaceId = computed(() => route.value.params.typeOrId as string)

  const tables = computed(() => baseTables.value.get(param.baseId) || [])
  const base = computed(() => bases.value.get(param.baseId))

  const openTable = async (table: SidebarTableNode, cmdOrCtrl = false, navigate = true) => {
	logger.debug(`>>> Entering openTable(table=${table},cmdOrCtrl=${cmdOrCtrl},navigate=${navigate})`);
    if (!table.base_id) return

    let base = bases.value.get(table.base_id)
    if (!base) {
	logger.debug(`openTable(table=${table},cmdOrCtrl=${cmdOrCtrl},navigate=${navigate}): base → ${base}`);
      await basesStore.loadProject(table.base_id)
      await loadProjectTables(table.base_id)

      base = bases.value.get(table.base_id)
      if (!base) throw new Error('Base not found')
    }

    let workspaceIdOrType = workspaceId.value ?? 'nc'
	logger.debug(`openTable(table=${table},cmdOrCtrl=${cmdOrCtrl},navigate=${navigate}): workspaceIdOrType → ${workspaceIdOrType}`);

    if (['nc', 'base'].includes(route.value.params.typeOrId as string)) {
      workspaceIdOrType = route.value.params.typeOrId as string
    }

    let baseIdOrBaseId = base.id

    if (['base'].includes(route.value.params.typeOrId as string)) {
      baseIdOrBaseId = route.value.params.baseId as string
    }

    const navigateToTable = async () => {
	logger.debug('>>> Entering navigateToTable()');
      if (navigate && openedViewsTab.value === 'view') {
        // TODO: use getFirstNonPersonalView(table?.views ?? [], { includeViewType: ViewTypes.GRID }) so we don't default to a personal or non-grid view
        let defaultView = table?.views?.[0]

        if (!defaultView && table.base_id) {
          const key = `${table.base_id}:${table.id}`
          const views = viewsByTable.value.get(key) ?? []

          defaultView = getFirstNonPersonalView(views)
        }

        const slug = defaultView ? getViewReadableUrlSlug({ tableTitle: table.title, viewOrViewTitle: defaultView }) : ''

        await navigateTo(
          `${cmdOrCtrl ? '#' : ''}/${workspaceIdOrType}/${baseIdOrBaseId}/${table?.id}${
            slug ? `/${defaultView!.id}/${slug}` : ''
          }`,
          cmdOrCtrl
            ? {
                open: navigateToBlankTargetOpenOption,
              }
            : undefined,
        )
      }

      table.isViewsLoading = true
	logger.debug(`openTable(table=${table},cmdOrCtrl=${cmdOrCtrl},navigate=${navigate}): table.isViewsLoading → ${table.isViewsLoading}`);

      try {
        await loadViews({ tableId: table.id as string, baseId: table.base_id as string })

        if (table.base_id) {
          const key = `${table.base_id}:${table.id}`
          const views = viewsByTable.value.get(key) ?? []
          if (navigate && openedViewsTab.value !== 'view' && views.length && views[0].id) {
            // find the default view and navigate to it, if not found navigate to the first one
            const defaultView = getFirstNonPersonalView(views)

            await navigateTo(
              `${cmdOrCtrl ? '#' : ''}/${workspaceIdOrType}/${baseIdOrBaseId}/${table?.id}/${
                defaultView.id
              }/${getViewReadableUrlSlug({ tableTitle: table.title, viewOrViewTitle: defaultView })}}/${openedViewsTab.value}`,
              cmdOrCtrl
                ? {
                    open: navigateToBlankTargetOpenOption,
                  }
                : undefined,
            )
          }
		logger.debug(`openTable(table=${table},cmdOrCtrl=${cmdOrCtrl},navigate=${navigate}): table.isMetaLoading → ${table.isMetaLoading}`);
        }
      } catch (e) {
        console.error(e)
      } finally {
        table.isViewsLoading = false
      }
    }

    const loadTableMeta = async () => {
	logger.debug('>>> Entering loadTableMeta()');
      table.isMetaLoading = true

      try {
        await getMeta(table.base_id as string, table.id as string)
      } catch (e) {
        console.error(e)
      } finally {
        table.isMetaLoading = false
		logger.debug('<<< Exiting loadTableMeta()');
      }
    }
    if (cmdOrCtrl) {
      await navigateToTable()
    } else {
      await Promise.all([navigateToTable(), loadTableMeta()])
    }
  }

  const createTable = async () => {
	logger.debug('>>> Entering createTable()');
    const { onTableCreate, baseId } = param

    if (table.title) {
      table.title = table.title.trim()
    }

    let sourceId = unref(param.sourceId)

	logger.debug(`createTable(): sourceId → ${sourceId}`);
    if (!(baseId in bases.value)) {
      await basesStore.loadProject(baseId)
    }

    if (!sourceId) {
      sourceId = bases.value.get(baseId)?.sources?.[0].id
      if (!sourceId) throw new Error('Source not found')
    }

    const sqlUi = await basesStore.getSqlUi(baseId, sourceId)
    const source = bases.value.get(baseId)?.sources?.find((s) => s.id === sourceId)

	logger.debug(`createTable(): sqlUi → ${sqlUi}`);
	logger.debug(`createTable(): source → ${source}`);
    if (!sqlUi) return
    const columns = sqlUi
      ?.getNewTableColumns()
      .filter((col: ColumnType) => {
        if (col.column_name === 'id' && table.columns.includes('id_ag')) {
          Object.assign(col, sqlUi?.getDataTypeForUiType({ uidt: UITypes.ID }, 'AG'))
          col.dtxp = sqlUi?.getDefaultLengthForDatatype(col.dt)
          col.dtxs = sqlUi?.getDefaultScaleForDatatype(col.dt)
          return true
        }
        return table.columns.includes(col.column_name!)
      })
      .map((column) => {
        if (!source) return column

        if (source.inflection_column !== 'camelize') {
          column.title = column.column_name
		logger.debug(`createTable(): column.title → ${column.title}`);
        }

        return column
      })

    try {
      const tableMeta = await $api.source.tableCreate(baseId, sourceId!, {
        ...table,
        columns,
      })
      $e('a:table:create')
      onTableCreate?.(tableMeta)
      refreshCommandPalette()

      await openTable(tableMeta)
    } catch (e: any) {
	logger.error('Exception in createTable():', (e as Error).message, e);
      message.error(await extractSdkResponseErrorMsg(e))
    }
	logger.debug('<<< Exiting createTable()');
  }

  watch(
    () => table.title,
    (title) => {
      table.table_name = `${title}`
    },
  )

  const generateUniqueTitle = () => {
	logger.debug('>>> Entering generateUniqueTitle()');
    table.title = generateTitle(t('objects.table'), tables.value, 'title')
	logger.debug('<<< Exiting generateUniqueTitle()');
  }

  const deleteTable = (table: TableType) => {
    $e('c:table:delete')
    // 'Click Submit to Delete The table'
    Modal.confirm({
      title: `${t('msg.info.deleteTableConfirmation')} : ${table.title}?`,
      wrapClassName: 'nc-modal-table-delete',
      okText: t('general.yes'),
      okType: 'danger',
      cancelText: t('general.no'),
      width: 450,
      async onOk() {
		logger.debug('>>> Entering onOk()');
        try {
          const meta = (await getMeta(table.base_id as string, table.id as string, true)) as TableType
		logger.debug(`onOk(): meta → ${meta}`);
          const relationColumns = meta?.columns?.filter((c) => c.uidt === UITypes.LinkToAnotherRecord && !isSystemColumn(c))

		logger.debug(`onOk(): relationColumns → ${relationColumns}`);
          if (relationColumns?.length && !isXcdbBase(table.source_id)) {
            const refColMsgs = await Promise.all(
              relationColumns.map(async (c, i) => {
                const refMeta = (await getMeta(
                  table.base_id as string,
                  (c?.colOptions as LinkToAnotherRecordType)?.fk_related_model_id as string,
                )) as TableType
                return `${i + 1}. ${c.title} is a LinkToAnotherRecord of ${(refMeta && refMeta.title) || c.title}`
              }),
            )
            message.info({ content: buildTableDeleteDependencyMessage(refColMsgs) })
            return
          }

          await $api.internal.postOperation(
            table.fk_workspace_id!,
            table.base_id!,
            {
              operation: 'tableDelete',
              tableId: table.id as string,
            },
            {},
          )

          await loadTables()

          removeMeta(table.base_id as string, table.id as string, true)
          refreshCommandPalette()
          // Deleted table successfully
          message.info(t('msg.info.tableDeleted'))
          $e('a:table:delete')

          // Navigate to base if no tables left or open first table
          if (tables.value.length === 0) {
            await navigateTo(
              baseUrl({
                id: base.value!.id!,
                type: 'database',
              }),
            )
          } else {
            await openTable(tables.value[0])
          }
        } catch (e: any) {
		logger.error('Exception in onOk():', (e as Error).message, e);
          message.error(await extractSdkResponseErrorMsg(e))
        }
		logger.debug('<<< Exiting onOk()');
      },
    })
  }

  return {
    table,
    tables,
    base,
    createTable,
    generateUniqueTitle,
    deleteTable,
    openTable,
  }
}
