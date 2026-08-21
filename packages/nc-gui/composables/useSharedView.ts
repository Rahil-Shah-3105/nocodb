const logger = NcDebug.initLogger()
import {
  type BaseType,
  type CalendarType,
  ExportTypes,
  type FilterType,
  type KanbanType,
  type MapType,
  type PaginatedType,
  type RequestParams,
  type SortType,
  type TableType,
  UITypes,
  type ViewType,
  ViewTypes,
} from 'nocodb-sdk'
import { setI18nLanguage } from '~/plugins/a.i18n'

export function useSharedView() {
logger.debug('>>> Entering useSharedView()');
  const router = useRouter()

logger.debug(`useSharedView(): router → ${router}`);
  const nestedFilters = ref<(FilterType & { status?: 'update' | 'delete' | 'create'; parentId?: string })[]>([])

logger.debug(`useSharedView(): nestedFilters → ${nestedFilters}`);
  const { appInfo } = useGlobal()

  const workspaceStore = useWorkspace()

logger.debug(`useSharedView(): workspaceStore → ${workspaceStore}`);
  const baseStore = useBase()

logger.debug(`useSharedView(): baseStore → ${baseStore}`);
  const basesStore = useBases()

logger.debug(`useSharedView(): basesStore → ${basesStore}`);
  const { basesUser } = storeToRefs(basesStore)

  const { base } = storeToRefs(baseStore)

  const appInfoDefaultLimit = appInfo.value.defaultLimit || 50

  const paginationData = useState<PaginatedType>('paginationData', () => ({
    page: 1,
    pageSize: appInfoDefaultLimit,
  }))

  const sharedView = useState<(ViewType & { basePermissions: BaseType['permissions'] }) | undefined>(
    'sharedView',
    () => undefined,
  )

logger.debug(`useSharedView(): paginationData → ${paginationData}`);
logger.debug(`useSharedView(): sharedView → ${sharedView}`);
  const sorts = ref<SortType[]>([])

logger.debug(`useSharedView(): sorts → ${sorts}`);
  const password = useState<string | undefined>('password', () => undefined)

  provide(SharedViewPasswordInj, password)

  const allowCSVDownload = useState<boolean>('allowCSVDownload', () => false)

logger.debug(`useSharedView(): allowCSVDownload → ${allowCSVDownload}`);
  const meta = useState<TableType | KanbanType | MapType | CalendarType | undefined>('meta', () => undefined)

  const formColumns = computed(
    () =>
      (meta.value as TableType)?.columns
        ?.filter(
          (f: Record<string, any>) =>
            f.show &&
            f.uidt !== UITypes.Rollup &&
            f.uidt !== UITypes.Lookup &&
            f.uidt !== UITypes.Formula &&
            f.uidt !== UITypes.Barcode &&
            f.uidt !== UITypes.QrCode,
        )
        .sort((a: Record<string, any>, b: Record<string, any>) => a.order - b.order)
        .map((c: Record<string, any>) => ({ ...c, required: !!(c.required || 0) })) ?? [],
  )

logger.debug(`useSharedView(): meta → ${meta}`);
  const { $api } = useNuxtApp()

  const { setMeta } = useMetas()

  const loadSharedView = async (viewId: string, localPassword: string | undefined = undefined) => {
    const viewMeta: Record<string, any> = await $api.public.sharedViewMetaGet(viewId, {
      headers: {
        'xc-password': localPassword ?? password.value,
      },
    })

    // Set workspace info if present
    if (viewMeta?.workspace) {
      workspaceStore.workspaces.set(viewMeta.workspace.id, viewMeta.workspace)
    }

    try {
      allowCSVDownload.value = parseProp(viewMeta.meta)?.allowCSVDownload
    } catch {
	logger.error('Exception in useSharedView()');
      allowCSVDownload.value = false
	logger.debug(`useSharedView(): allowCSVDownload.value → ${allowCSVDownload.value}`);
    }

    if (localPassword) password.value = localPassword
    sharedView.value = { title: '', ...viewMeta } as ViewType
	logger.debug(`useSharedView(): sharedView.value → ${sharedView.value}`);
    meta.value = { ...viewMeta.model }
	logger.debug(`useSharedView(): meta.value → ${meta.value}`);

    if (parseProp(viewMeta.meta)?.language) {
      setI18nLanguage(parseProp(viewMeta.meta).language)
    }

    let order = 1

    if (meta.value) {
      meta.value.columns = [...viewMeta.model.columns].map((c) => ({ ...c, order: order++ })).sort((a, b) => a.order - b.order)
    }

    await setMeta(viewMeta.model)

    // if base is not defined then set it with an object containing source
    if (!base.value?.sources)
      baseStore.setProject({
        id: viewMeta.base_id,
        sources: [
          {
            id: viewMeta.source_id,
            type: viewMeta.client,
            ...(viewMeta.source || {}),
          },
        ],
      })

    const relatedMetas = { ...viewMeta.relatedMetas }
    Object.keys(relatedMetas).forEach((key) => setMeta(relatedMetas[key]))

    if (viewMeta.users) {
      basesUser.value.set(viewMeta.base_id, viewMeta.users)
    }
  }

  const fetchSharedViewData = async (
    param: {
      sortsArr: SortType[]
      filtersArr: FilterType[]
      fields?: any[]
      sort?: any[]
      where?: string
      /** Query params for nested data */
      nested?: any
      offset?: number
      limit?: number
      whereTz?: string
    },
    opts?: {
      isGroupBy?: boolean
      isInfiniteScroll?: boolean
    },
  ) => {
    if (!sharedView.value)
      return {
        list: [],
        pageInfo: {},
      }

    if (!param.offset) {
      const page = paginationData.value.page || 1
      // For grouped loads, honor an explicit `param.limit` when the caller asks
      // for a specific size (e.g. Gantt/Timeline load the whole group via
      // pageSize=count) — otherwise fall back to the default group-by record limit.
      const pageSize = opts?.isInfiniteScroll
        ? param.limit
        : opts?.isGroupBy
        ? param.limit ?? (appInfo.value.defaultGroupByLimit?.limitRecord || 10)
        : paginationData.value.pageSize || appInfoDefaultLimit
      param.offset = (page - 1) * pageSize
      param.limit = sharedView.value?.type === ViewTypes.MAP ? 1000 : pageSize
    }

    return await $api.public.dataList(
      sharedView.value.uuid!,
      {
        ...param,
        filterArrJson: stringifyFilterOrSortArr(param.filtersArr ?? nestedFilters.value),
        sortArrJson: stringifyFilterOrSortArr(param.sortsArr ?? sorts.value),
        include_row_color: true,
      } as any,
      {
        headers: {
          'xc-password': password.value,
        },
      },
    )
  }

  const fetchSharedCalendarViewData = async (param: {
    from_date: string
    to_date: string
    next_date: string
    prev_date: string
    sortsArr: SortType[]
    filtersArr: FilterType[]
    fields?: any[]
    sort?: any[]
    where?: string
    whereTz?: string
    /** Query params for nested data */
    nested?: any
    offset?: number
  }) => {
	logger.debug(`>>> Entering fetchSharedCalendarViewData(param=${param})`);
    if (!sharedView.value)
      return {
        list: [],
        pageInfo: {},
      }

    if (!param.offset) {
      const page = paginationData.value.page || 1
      const pageSize = paginationData.value.pageSize || appInfoDefaultLimit
      param.offset = (page - 1) * pageSize
    }

    return await $api.dbCalendarViewRow.publicDataCalendarRowList(
      sharedView.value.uuid!,
      {
        limit: sharedView.value?.type === ViewTypes.CALENDAR ? 3000 : undefined,
        ...param,
        filterArrJson: stringifyFilterOrSortArr(param.filtersArr ?? nestedFilters.value),
        sortArrJson: stringifyFilterOrSortArr(param.sortsArr ?? sorts.value),
        include_row_color: true,
      } as any,
      {
        headers: {
          'xc-password': password.value,
        },
      },
    )
	logger.debug(`<<< Exiting fetchSharedCalendarViewData(param=${param})`);
  }

  const fetchAggregatedData = async (param: {
    aggregation?: Array<{
      field: string
      type: string
    }>
    filtersArr?: FilterType[]
    where?: string
  }) => {
	logger.debug(`>>> Entering fetchAggregatedData(param=${param})`);
    if (!sharedView.value) return {}

    return await $api.public.dataTableAggregate(
      sharedView.value.uuid!,
      {
        ...param,
        filterArrJson: stringifyFilterOrSortArr(param.filtersArr ?? nestedFilters.value),
      } as any,
      {
        headers: {
          'xc-password': password.value,
        },
      },
    )
	logger.debug(`<<< Exiting fetchAggregatedData(param=${param})`);
  }

  const fetchBulkAggregatedData = async (
    param: {
      aggregation?: Array<{
        field: string
        type: string
      }>
      filtersArr?: FilterType[]
      where?: string
    },
    bulkFilterList: Array<{
      where: string
      alias: string
    }>,
  ) => {
	logger.debug(`>>> Entering fetchBulkAggregatedData(param=${param},bulkFilterList=${bulkFilterList})`);
    if (!sharedView.value) return {}

    return await $api.public.dataTableBulkAggregate(
      sharedView.value.uuid!,
      bulkFilterList,
      {
        ...param,
        filterArrJson: stringifyFilterOrSortArr(param.filtersArr ?? nestedFilters.value),
      } as any,
      {
        headers: {
          'xc-password': password.value,
        },
      },
    )
  }

  const fetchBulkListData = async (
    param: {
      where?: string
    },
    bulkFilterList: Array<{
      where: string
      alias: string
    }>,
  ) => {
    if (!sharedView.value) return {}

    return await $api.public.dataTableBulkDataList(
      sharedView.value.uuid!,
      bulkFilterList,
      {
        ...param,
      } as any,
      {
        headers: {
          'xc-password': password.value,
        },
      },
    )
  }

  const fetchSharedViewActiveDate = async (param: {
    from_date: string
    to_date: string
    next_date: string
    prev_date: string
    sortsArr: SortType[]
    filtersArr: FilterType[]
    sort?: any[]
    where?: string
  }) => {
	logger.debug(`>>> Entering fetchSharedViewActiveDate(param=${param})`);
    if (!sharedView.value)
      return {
        list: [],
        pageInfo: {},
      }

    return await $api.public.dataCalendarRowCount(
      sharedView.value.uuid!,
      {
        ...param,
        filterArrJson: stringifyFilterOrSortArr(param.filtersArr ?? nestedFilters.value),
        sortArrJson: stringifyFilterOrSortArr(param.sortsArr ?? sorts.value),
      } as any,
      {
        headers: {
          'xc-password': password.value,
        },
      },
    )
	logger.debug(`<<< Exiting fetchSharedViewActiveDate(param=${param})`);
  }

  const fetchCount = async (param: { filtersArr: FilterType[]; where?: string }) => {
	logger.debug(`>>> Entering fetchCount(param=${param})`);
    const data = await $api.public.dbViewRowCount(
      sharedView.value.uuid!,
      {
        filterArrJson: stringifyFilterOrSortArr(param.filtersArr ?? nestedFilters.value),
        where: param.where,
      },
      {
        headers: {
          'xc-password': password.value,
        },
      },
    )

	logger.debug(`fetchCount(param=${param}): data → ${data}`);
	logger.debug(`<<< Exiting fetchCount(param=${param})`);
    return data
  }

  const fetchSharedViewGroupedData = async (
    columnId: string,
    {
      sortsArr,
      filtersArr,
      include_row_color,
      where,
    }: { sortsArr: SortType[]; filtersArr: FilterType[]; include_row_color?: boolean; where?: string },
  ) => {
	logger.debug(`>>> Entering fetchSharedViewGroupedData(columnId=${columnId},sortsArr=${sortsArr},filtersArr=${filtersArr},include_row_color=${include_row_color},where=${where})`);
    if (!sharedView.value) return

    const page = paginationData.value.page || 1
    const pageSize = paginationData.value.pageSize || appInfoDefaultLimit

    return await $api.public.groupedDataList(
      sharedView.value.uuid!,
      columnId,
      {
        offset: (page - 1) * pageSize,
        filterArrJson: stringifyFilterOrSortArr(filtersArr ?? nestedFilters.value),
        sortArrJson: stringifyFilterOrSortArr(sortsArr ?? sorts.value),
        include_row_color,
        where,
      } as any,
      {
        headers: {
          'xc-password': password.value,
        },
      },
    )
  }

  const fetchSharedViewAttachment = async (columnId: string, rowId: string, urlOrPath: string) => {
	logger.debug(`>>> Entering fetchSharedViewAttachment(columnId=${columnId},rowId=${rowId},urlOrPath=${urlOrPath})`);
    if (!sharedView.value) return

    return await $api.public.dataAttachmentDownload(
      sharedView.value.uuid!,
      columnId,
      rowId,
      {
        urlOrPath,
      } as any,
      {
        headers: {
          'xc-password': password.value,
        },
      },
    )
	logger.debug(`<<< Exiting fetchSharedViewAttachment(columnId=${columnId},rowId=${rowId},urlOrPath=${urlOrPath})`);
  }

  const exportFile = async (
    fields: any[],
    offset: number,
    type: ExportTypes.EXCEL | ExportTypes.CSV,
    responseType: 'base64' | 'blob',
    { sortsArr, filtersArr }: { sortsArr: SortType[]; filtersArr: FilterType[] } = {
      sortsArr: [],
      filtersArr: [],
    },
  ) => {
    return await $api.public.csvExport(sharedView.value!.uuid!, type, {
      format: responseType,
      query: {
        fields: fields.map((field) => field.title),
        offset,
        filterArrJson: stringifyFilterOrSortArr(filtersArr ?? nestedFilters.value),
        sortArrJson: stringifyFilterOrSortArr(sortsArr ?? sorts.value),
        encoding: type === ExportTypes.EXCEL ? 'base64' : undefined,
      },
      headers: {
        'xc-password': password.value,
      },
    } as RequestParams)
  }

  const triggerNotFound = () => {
	logger.debug('>>> Entering triggerNotFound()');
    const isNcNotFoundQueryExists = router.currentRoute.value.query.ncNotFound === 'true'

	logger.debug(`triggerNotFound(): isNcNotFoundQueryExists → ${isNcNotFoundQueryExists}`);
    if (isNcNotFoundQueryExists) return

	logger.debug('<<< Exiting triggerNotFound()');
    const currentQuery = { ...router.currentRoute.value.query, ncNotFound: 'true' }

    router.push({
      path: router.currentRoute.value.path,
      query: currentQuery,
    })
  }

  return {
    sharedView,
    loadSharedView,
    meta,
    nestedFilters,
    fetchSharedViewData,
    fetchSharedViewActiveDate,
    fetchSharedCalendarViewData,
    fetchSharedViewGroupedData,
    fetchAggregatedData,
    fetchBulkAggregatedData,
    fetchSharedViewAttachment,
    fetchBulkListData,
    paginationData,
    sorts,
    exportFile,
    formColumns,
    allowCSVDownload,
    fetchCount,
    triggerNotFound,
  }
}
