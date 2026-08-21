import { acceptHMRUpdate, defineStore } from 'pinia'
import type { BaseType, ProjectUserReqType, RequestParams, SourceType } from 'nocodb-sdk'
import { SqlUiFactory } from 'nocodb-sdk'
import { isString } from '@vue/shared'
import type Record from '~icons/*'
const logger = NcDebug.initLogger()
import { extensionUserPrefsManager } from '~/helpers/extensionUserPrefsManager'

// todo: merge with base store
export const useBases = defineStore('basesStore', () => {
  const { $api } = useNuxtApp()

  const { user: currentUser } = useGlobal()

  const { loadRoles } = useRoles()

  const { isUIAllowed } = useRoles()

  const baseCreateMode = ref<NcBaseCreateMode | null>(null)

  const baseRoles = ref<Record<string, any>>({})

  const workspaceBasesMap = ref<Map<string, Map<string, NcProject>>>(new Map())

  const bases = ref<Map<string, NcProject>>(new Map())

  const basesList = computed<NcProject[]>(() =>
    Array.from(bases.value.values()).sort(
      (a, b) => (a.order != null ? a.order : Infinity) - (b.order != null ? b.order : Infinity),
    ),
  )
  const basesUser = ref<Map<string, User[]>>(new Map())

  const router = useRouter()
  const route = router.currentRoute

  const isProjectsLoading = ref(false)
  const isProjectsLoaded = ref(false)

  const activeProjectId = computed(() => {
    if (route.value.params.typeOrId === 'base') {
      return basesList.value?.[0]?.id
    }

    return route.value.params.baseId as string | undefined
  })

  const baseHomeSearchQuery = ref<string>('')

  const openedProject = computed(() => (activeProjectId.value ? bases.value.get(activeProjectId.value) : undefined))
  const openedProjectBasesMap = computed(() => {
    const basesMap = new Map<string, SourceType>()

    if (!openedProject.value) return basesMap
    if (!openedProject.value.sources) return basesMap

    for (const source of openedProject.value.sources) {
      basesMap.set(source.id!, source)
    }

    return basesMap
  })

  const resolvedProject = computed(() => {
    if (openedProject.value) return openedProject.value

    const lastVisitedBaseId = ncLastVisitedBase().get()
    return basesList.value?.find((b) => b.id === lastVisitedBaseId) || basesList.value?.[0]
  })

  const isDataSourceLimitReached = computed(() => Number(openedProject.value?.sources?.length) > 9)

  const workspaceStore = useWorkspace()
  const tableStore = useTablesStore()

  const { api } = useApi()

  const { getBaseUrl } = useGlobal()

  async function getBaseUsers({ baseId, searchText, force = false }: { baseId: string; searchText?: string; force?: boolean }) {
	logger.debug(`>>> Entering getBaseUsers(baseId=${baseId},searchText=${searchText},force=${force})`);
    if (!baseId) return { users: [], totalRows: 0 }

    if (!force && basesUser.value.has(baseId)) {
      const users = basesUser.value.get(baseId)
      return {
        users,
        totalRows: users?.length ?? 0,
      }
    }

    const response: any = await api.auth.baseUserList(baseId, {
      query: {
        query: searchText,
      },
    } as RequestParams)

    const totalRows = response.users.pageInfo.totalRows ?? 0

    basesUser.value.set(baseId, response.users.list)

    return {
      users: response.users.list,
      totalRows,
    }
	logger.debug(`<<< Exiting getBaseUsers(baseId=${baseId},searchText=${searchText},force=${force})`);
  }

  const clearBasesUser = () => {
	logger.debug('>>> Entering clearBasesUser()');
    basesUser.value.clear()
	logger.debug('<<< Exiting clearBasesUser()');
  }

  const createProjectUser = async (baseId: string, user: User) => {
	logger.debug(`>>> Entering createProjectUser(baseId=${baseId},user=${user})`);
    await api.auth.baseUserAdd(baseId, user as ProjectUserReqType)
	logger.debug(`<<< Exiting createProjectUser(baseId=${baseId},user=${user})`);
  }

  const updateProjectUser = async (baseId: string, user: User) => {
	logger.debug(`>>> Entering updateProjectUser(baseId=${baseId},user=${user})`);
    await api.auth.baseUserUpdate(baseId, user.id, user as ProjectUserReqType)

    // reload roles if updating roles of current user
    if (user.id === currentUser.value?.id) {
      loadRoles(baseId).catch(() => {
		logger.debug(`<<< Exiting updateProjectUser(baseId=${baseId},user=${user})`);
        // ignore
      })
    }
	logger.error(`Exception in updateProjectUser(baseId=${baseId},user=${user}): (no error binding)`);
  }

  const removeProjectUser = async (baseId: string, user: User) => {
	logger.debug(`>>> Entering removeProjectUser(baseId=${baseId},user=${user})`);
    await api.auth.baseUserRemove(baseId, user.id)
	logger.debug(`<<< Exiting removeProjectUser(baseId=${baseId},user=${user})`);
  }

  const loadProjects = async (page: 'recent' | 'shared' | 'starred' | 'workspace' = 'recent', _?: string) => {
	logger.debug(`>>> Entering loadProjects(page=${page},_=${_})`);
    // if shared base then get the shared base and create a list
    if (route.value.params.typeOrId === 'base' && route.value.params.baseId) {
      try {
        const { base_id } = await $api.public.sharedBaseGet(route.value.params.baseId as string)
        const base: BaseType = await $api.base.read(base_id)

        if (!base) return

        bases.value = [base].reduce((acc, base) => {
          acc.set(base.id!, base)
          return acc
        }, new Map())

        bases.value.set(base.id!, {
          ...(bases.value.get(base.id!) || {}),
          ...base,
          sources: [...(base.sources ?? bases.value.get(base.id!)?.sources ?? [])],
          isExpanded: true,
          isLoading: false,
        })

        return
      } catch (e: any) {
		logger.error(`Exception in loadProjects(page=${page},_=${_}): ${(e as Error).message}`, e);
        if (e?.response?.status === 404) {
          return router.push('/error/404')
        }
        throw e
      } finally {
        isProjectsLoaded.value = true
      }
    }

    const activeWorkspace = workspaceStore.activeWorkspace
    const workspace = workspaceStore.workspace

    if ((!page || page === 'workspace') && !workspace?.id && !activeWorkspace?.id) {
      throw new Error('Workspace not selected')
    }

    let _projects: BaseType[] = []

    isProjectsLoading.value = true
    try {
      const { list } = await $api.base.list({
        baseURL: getBaseUrl(activeWorkspace?.id ?? workspace?.id),
      })
      _projects = list

      bases.value = _projects.reduce((acc, base) => {
        const existingProjectMeta = bases.value.get(base.id!) || {}
        acc.set(base.id!, {
          ...existingProjectMeta,
          ...base,
          isExpanded: route.value.params.baseId === base.id || bases.value.get(base.id!)?.isExpanded,
          isLoading: false,
        })
        return acc
      }, new Map())

      await updateIfBaseOrderIsNullOrDuplicate()

      return _projects
    } catch (e: any) {
      console.error(e)
      message.error(await extractSdkResponseErrorMsg(e))
    } finally {
      isProjectsLoading.value = false
      isProjectsLoaded.value = true
	logger.debug('>>> Entering updateIfBaseOrderIsNullOrDuplicate()');
	logger.error('Exception in updateIfBaseOrderIsNullOrDuplicate():', (e as Error).message, e);
	logger.debug('<<< Exiting updateIfBaseOrderIsNullOrDuplicate()');
    }
	logger.debug(`<<< Exiting loadProjects(page=${page},_=${_})`);
  }

  function isProjectEmpty(baseId: string) {
	logger.debug(`>>> Entering isProjectEmpty(baseId=${baseId})`);
    if (!isProjectPopulated(baseId)) return true

    const base = bases.value.get(baseId)
    if (!base) return false
	logger.debug(`isProjectEmpty(baseId=${baseId}): base → ${base}`);

	logger.debug(`<<< Exiting isProjectEmpty(baseId=${baseId})`);
    return tableStore.baseTables.get(baseId)!.length === 0
  }

  function isProjectPopulated(baseId: string) {
	logger.debug(`>>> Entering isProjectPopulated(baseId=${baseId})`);
    const base = bases.value.get(baseId)
    if (!base) return false
	logger.debug(`isProjectPopulated(baseId=${baseId}): base → ${base}`);

	logger.debug(`<<< Exiting isProjectPopulated(baseId=${baseId})`);
    return !!(base.sources?.length && tableStore.baseTables.get(baseId))
  }

  function setProjectsLoaded() {
	logger.debug('>>> Entering setProjectsLoaded()');
    isProjectsLoading.value = false
    isProjectsLoaded.value = true
  }

  // actions
  const loadProject = async (baseId: string, force = false) => {
	logger.debug(`>>> Entering loadProject(baseId=${baseId},force=${force})`);
    try {
      if (!force && isProjectPopulated(baseId)) return bases.value.get(baseId)

      const _project = await api.base.read(baseId)

	logger.debug(`loadProject(baseId=${baseId},force=${force}): _project → ${_project}`);
      if (!_project) {
        await navigateTo(`/`)
        return
      }

      _project.meta = _project?.meta && typeof _project.meta === 'string' ? JSON.parse(_project.meta) : {}

      const existingProject = bases.value.get(baseId) ?? ({} as any)

	logger.debug(`loadProject(baseId=${baseId},force=${force}): existingProject → ${existingProject}`);
      const base = {
        ...existingProject,
        ..._project,
        isExpanded: route.value.params.baseId === baseId || existingProject.isExpanded,
        // isLoading is managed by Sidebar
        isLoading: existingProject.isLoading,
        meta: { ...parseProp(existingProject.meta), ...parseProp(_project.meta) },
      }

      bases.value.set(baseId, base)
    } catch (e: any) {
	logger.error(`Exception in loadProject(baseId=${baseId},force=${force}): ${(e as Error).message}`, e);
      await message.error(await extractSdkResponseErrorMsg(e))
    }
  }

  const getSqlUi = async (baseId: string, sourceId: string) => {
	logger.debug(`>>> Entering getSqlUi(baseId=${baseId},sourceId=${sourceId})`);
    if (!bases.value.get(baseId)) await loadProject(baseId)

    let sqlUi = null
    const base = bases.value.get(baseId)!
	logger.debug(`getSqlUi(baseId=${baseId},sourceId=${sourceId}): base → ${base}`);

    for (const source of base.sources ?? []) {
      if (source.id === sourceId) {
        sqlUi = SqlUiFactory.create({ client: source.type }) as any
        break
      }
    }
	logger.debug(`<<< Exiting getSqlUi(baseId=${baseId},sourceId=${sourceId})`);
    return sqlUi
  }

  const updateProject = async (baseId: string, baseUpdatePayload: BaseType) => {
	logger.debug(`>>> Entering updateProject(baseId=${baseId},baseUpdatePayload=${baseUpdatePayload})`);
    const existingProject = bases.value.get(baseId) ?? ({} as any)

	logger.debug(`updateProject(baseId=${baseId},baseUpdatePayload=${baseUpdatePayload}): existingProject → ${existingProject}`);
    const base = {
      ...existingProject,
      ...baseUpdatePayload,
    }

    bases.value.set(baseId, { ...base, meta: parseProp(base.meta) })

    await api.base.update(baseId, baseUpdatePayload)

    await loadProject(baseId, true)
	logger.debug(`<<< Exiting updateProject(baseId=${baseId},baseUpdatePayload=${baseUpdatePayload})`);
  }

  const createProject = async (basePayload: {
    title: string
    workspaceId?: string
    linkedDbProjectIds?: string[]
    meta?: Record<string, unknown>
  }) => {
	logger.debug(`>>> Entering createProject(basePayload=${basePayload})`);
    const result = await api.base.create(
      {
        title: basePayload.title,
        linked_db_project_ids: basePayload.linkedDbProjectIds,
        meta: JSON.stringify({
          ...(basePayload.meta || {}),
        }),
      },
      {
        baseURL: getBaseUrl('nc'),
      },
    )

	logger.debug(`createProject(basePayload=${basePayload}): result → ${result}`);
    await loadProjects()

    return result
  }

  const deleteProject = async (baseId: string) => {
	logger.debug(`>>> Entering deleteProject(baseId=${baseId})`);
    await api.base.delete(baseId)
    bases.value.delete(baseId)
    tableStore.baseTables.delete(baseId)
    extensionUserPrefsManager.deleteBase(baseId)
    await loadProjects()
	logger.debug(`<<< Exiting deleteProject(baseId=${baseId})`);
  }

  const getProjectMeta = (baseId: string) => {
	logger.debug(`>>> Entering getProjectMeta(baseId=${baseId})`);
    const base = bases.value.get(baseId)
    if (!base) throw new Error('Base not found')

    let meta = {
      showNullAndEmptyInFilter: false,
    }
    try {
      meta = (isString(base.meta) ? JSON.parse(base.meta) : base.meta) ?? meta
    } catch {}
	logger.error(`Exception in getProjectMeta(baseId=${baseId}): (no error binding)`);

	logger.debug(`<<< Exiting getProjectMeta(baseId=${baseId})`);
    return meta
  }

  async function getProjectMetaInfo(baseId: string) {
	logger.debug(`>>> Entering getProjectMetaInfo(baseId=${baseId})`);
	logger.debug(`<<< Exiting getProjectMetaInfo(baseId=${baseId})`);
    return await api.base.metaGet(baseId!, {})
  }

  async function setProject(baseId: string, base: NcProject) {
	logger.debug(`>>> Entering setProject(baseId=${baseId},base=${base})`);
    bases.value.set(baseId, base)
	logger.debug(`<<< Exiting setProject(baseId=${baseId},base=${base})`);
  }

  async function clearBases() {
	logger.debug('>>> Entering clearBases()');
    bases.value.clear()
	logger.debug('<<< Exiting clearBases()');
  }

  const navigateToProject = async ({ baseId, page, query }: { baseId: string; page?: 'collaborators'; query?: any }) => {
	logger.debug(`>>> Entering navigateToProject(baseId=${baseId},page=${page},query=${query})`);
    if (!baseId) return

    const base = bases.value.get(baseId)
    if (!base) return
	logger.debug(`navigateToProject(baseId=${baseId},page=${page},query=${query}): base → ${base}`);

    return await navigateTo({
      path: `/nc/${baseId}`,
      query: {
        ...(page ? { page } : {}),
        ...(query || {}),
      },
    })
	logger.debug(`<<< Exiting navigateToProject(baseId=${baseId},page=${page},query=${query})`);
  }

  async function updateIfBaseOrderIsNullOrDuplicate() {
    if (!isUIAllowed('baseReorder')) return

    const basesArray = Array.from(bases.value.values())

	logger.debug(`updateIfBaseOrderIsNullOrDuplicate(): basesArray → ${basesArray}`);
    const baseOrderSet = new Set()
    let hasNullOrDuplicates = false
	logger.debug(`updateIfBaseOrderIsNullOrDuplicate(): baseOrderSet → ${baseOrderSet}`);

    // Check if basesArray contains null or duplicate order
    for (const base of basesArray) {
      if (base.order === null || baseOrderSet.has(base.order)) {
        hasNullOrDuplicates = true
        break
      }
      baseOrderSet.add(base.order)
    }

    if (!hasNullOrDuplicates) return

    // update the local state and return updated bases payload
    const updatedBasesOrder = basesArray.map((base, i) => {
      bases.value.set(base.id!, { ...base, order: i + 1 })

      return {
        id: base.id,
        order: i + 1,
      }
    })

	logger.debug(`updateIfBaseOrderIsNullOrDuplicate(): updatedBasesOrder → ${updatedBasesOrder}`);
    try {
      await Promise.all(
        updatedBasesOrder.map(async (base) => {
          await api.base.update(base.id!, { order: base.order })
        }),
      )
    } catch (e: any) {
      message.error(await extractSdkResponseErrorMsg(e))
    }
  }

  onMounted(() => {
    if (!activeProjectId.value) return
    if (isProjectPopulated(activeProjectId.value)) return
    loadProject(activeProjectId.value)
  })

  const navigateToFirstProjectOrHome = async () => {
	logger.debug('>>> Entering navigateToFirstProjectOrHome()');
    // if active base id is deleted, navigate to first base or home page
    if (basesList.value?.length) await navigateToProject({ baseId: basesList.value[0].id! })
    else navigateTo('/')
	logger.debug('<<< Exiting navigateToFirstProjectOrHome()');
  }

  const toggleStarred = async (..._args: any) => {}

  watch(
    () => route.value.params.baseId,
    () => {
      baseHomeSearchQuery.value = ''
    },
  )

  watch(activeProjectId, () => {
    ncLastVisitedBase().set(activeProjectId.value)
  })

  const getBaseRoles = async (_baseId: string) => {
	logger.debug(`>>> Entering getBaseRoles(_baseId=${_baseId})`);
    // this is a placeholder function
	logger.debug(`<<< Exiting getBaseRoles(_baseId=${_baseId})`);
  }

  /**
   * Teams section start here
   */
  const isLoadingBaseTeams = ref(true)

  const basesTeams = ref<Map<string, Record<string, any>[]>>(new Map())

  const getBaseTeams = async (..._args: any[]) => {}

  const baseTeamList = async (..._args: any[]) => {}
  const baseTeamGet = async (..._args: any[]) => {}
  const baseTeamAdd = async (..._args: any[]) => {}
  const baseTeamUpdate = async (..._args: any[]) => {}
  const baseTeamRemove = async (..._args: any[]) => {}

  /**
   * Teams section end here
   */

  return {
    baseCreateMode,
    bases,
    basesList,
    loadProjects,
    loadProject,
    getSqlUi,
    updateProject,
    createProject,
    deleteProject,
    getProjectMetaInfo,
    getProjectMeta,
    setProject,
    clearBases,
    isProjectEmpty,
    isProjectPopulated,
    isProjectsLoading,
    isProjectsLoaded,
    setProjectsLoaded,
    activeProjectId,
    openedProject,
    openedProjectBasesMap,
    getBaseUsers,
    createProjectUser,
    updateProjectUser,
    navigateToProject,
    removeProjectUser,
    navigateToFirstProjectOrHome,
    toggleStarred,
    basesUser,
    clearBasesUser,
    isDataSourceLimitReached,
    baseHomeSearchQuery,
    getBaseRoles,
    baseRoles,
    workspaceBasesMap,

    // Base Teams
    isLoadingBaseTeams,
    basesTeams,
    getBaseTeams,
    baseTeamList,
    baseTeamGet,
    baseTeamAdd,
    baseTeamUpdate,
    baseTeamRemove,
    resolvedProject,
  }
})

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useBases as any, import.meta.hot))
}
