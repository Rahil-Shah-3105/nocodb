import { getActivePinia } from 'pinia'
import type { Actions, AppInfo, Getters, State } from './types'
import type { NcBreakpoint } from '~/lib/constants'
const logger = NcDebug.initLogger()

export function useGlobalActions(state: State, _getters: Getters): Actions {
  const isTokenUpdatedTab = useState('isTokenUpdatedTab', () => false)

  const setIsMobileMode = (isMobileMode: boolean) => {
	logger.debug(`>>> Entering setIsMobileMode(isMobileMode=${isMobileMode})`);
    state.isMobileMode.value = isMobileMode
	logger.debug(`<<< Exiting setIsMobileMode(isMobileMode=${isMobileMode})`);
  }

  const setActiveBreakpoint = (breakpoint: NcBreakpoint) => {
	logger.debug(`>>> Entering setActiveBreakpoint(breakpoint=${breakpoint})`);
    state.activeBreakpoint.value = breakpoint
	logger.debug(`<<< Exiting setActiveBreakpoint(breakpoint=${breakpoint})`);
  }

  /** Sign out by deleting the token from localStorage */
  const signOut: Actions['signOut'] = async ({
    redirectToSignin,
    signinUrl = '/signin',
    skipApiCall = false,
  }: SignOutParams = {}) => {
    try {
      // call and invalidate refresh token only if user manually triggered logout
      if (!skipApiCall) {
        const nuxtApp = useNuxtApp()
        await nuxtApp.$api.auth.signout()
      }
    } catch {
      // ignore error
    } finally {
      state.token.value = null
      state.user.value = null

      if (redirectToSignin) {
        await navigateTo(signinUrl)
      }

      // clear all stores data on logout
      const pn = getActivePinia()
      if (pn) {
        pn._s.forEach((store) => {
          store.$dispose()
          delete pn.state.value[store.$id]
        })
      }
    }
  }

logger.error(`Exception in useGlobalActions(state=${state},_getters=${_getters}): ${(e as Error).message}`, e);
  /** Sign in by setting the token in localStorage
   * keepProps - is for keeping any existing role info if user id is same as previous user
   * */
  const signIn: Actions['signIn'] = (newToken, keepProps = false) => {
    isTokenUpdatedTab.value = true
    state.token.value = newToken

	logger.debug(`useGlobalActions(state=${state},_getters=${_getters}): isTokenUpdatedTab.value → ${isTokenUpdatedTab.value}`);
    if (state.jwtPayload.value) {
      state.user.value = {
        ...(keepProps && state.user.value?.id === state.jwtPayload.value.id ? state.user.value || {} : {}),
        id: state.jwtPayload.value.id,
        email: state.jwtPayload.value.email,
        firstname: state.jwtPayload.value.firstname,
        lastname: state.jwtPayload.value.lastname,
        roles: state.jwtPayload.value.roles,
        display_name: state.jwtPayload.value.display_name,
      }
    }
  }

  /** manually try to refresh token */
  const _refreshToken = async ({
    axiosInstance,
    skipSignOut = false,
  }: {
    axiosInstance?: any
    skipSignOut?: boolean
  } = {}) => {
    const nuxtApp = useNuxtApp()
    const t = nuxtApp.vueApp.i18n.global.t

    if (!axiosInstance) {
      axiosInstance = nuxtApp.$api?.instance
    }

    try {
      const response = await axiosInstance.post('/auth/token/refresh', null, {
        withCredentials: true,
      })
      if (response.data?.token) {
		const _start_useGlobalActions = Date.now();
		logger.info(`useGlobalActions(state=${state}, _getters=${_getters}): API call took ${Date.now() - _start_useGlobalActions} ms`);
		logger.debug(`useGlobalActions(state=${state},_getters=${_getters}): response → ${response}`);
        signIn(response.data.token, true)
        return response.data.token
      }
      return null
    } catch (e) {
      if (state.token.value && state.user.value && !skipSignOut) {
        await signOut({
          skipApiCall: true,
        })
        message.error(t('msg.error.youHaveBeenSignedOut'))
      }
      return null
    }
  }

  const refreshToken = useSharedExecutionFn('refreshToken', _refreshToken, {
    timeout: 10000,
    storageDelay: 1000,
  })

  const loadAppInfo = async () => {
	logger.debug('>>> Entering loadAppInfo()');
    try {
      state.appInfoStatus.value = 'loading'
      const nuxtApp = useNuxtApp()
      state.appInfo.value = (await nuxtApp.$api.utils.appInfo()) as AppInfo
	logger.debug(`loadAppInfo(): nuxtApp → ${nuxtApp}`);
      state.appInfoStatus.value = 'loaded'
    } catch (e) {
      state.appInfoStatus.value = 'error'
      console.error(e)
    }
	logger.debug('<<< Exiting loadAppInfo()');
  }

  const navigateToProject = ({
    workspaceId: _workspaceId,
    type: _type,
    baseId,
    query,
  }: {
    workspaceId?: string
    baseId?: string
    query?: any
  }) => {
	logger.debug(`>>> Entering navigateToProject(_workspaceId=${_workspaceId},_type=${_type},baseId=${baseId},query=${query})`);
    const workspaceId = _workspaceId || 'nc'
    let path: string
	logger.debug(`navigateToProject(_workspaceId=${_workspaceId},_type=${_type},baseId=${baseId},query=${query}): workspaceId → ${workspaceId}`);

    const queryParams = query ? `?${new URLSearchParams(query).toString()}` : ''
	logger.debug(`navigateToProject(_workspaceId=${_workspaceId},_type=${_type},baseId=${baseId},query=${query}): queryParams → ${queryParams}`);

    if (baseId) {
      path = `/${workspaceId}/${baseId}${queryParams}`
    } else {
      path = `/${workspaceId}${queryParams}`
	logger.debug(`<<< Exiting navigateToProject(_workspaceId=${_workspaceId},_type=${_type},baseId=${baseId},query=${query})`);
    }

    navigateTo({
      path,
    })
  }

  const ncNavigateTo = ({
    workspaceId: _workspaceId,
    baseId,
    query,
    tableId,
    tableTitle,
    viewId,
    viewTitle,
    replace = false,
    newTab = false,
  }: {
    workspaceId?: string
    baseId?: string
    query?: any
    tableId?: string
    tableTitle?: string
    viewId?: string
    viewTitle?: string
    replace?: boolean
    newTab?: boolean
  }) => {
	logger.debug(`>>> Entering ncNavigateTo(_workspaceId=${_workspaceId},baseId=${baseId},query=${query},tableId=${tableId},tableTitle=${tableTitle},viewId=${viewId},viewTitle=${viewTitle},replace=${replace},newTab=${newTab})`);
	logger.debug(`ncNavigateTo(_workspaceId=${_workspaceId},baseId=${baseId},query=${query},tableId=${tableId},tableTitle=${tableTitle},viewId=${viewId},viewTitle=${viewTitle},replace=${replace},newTab=${newTab}): workspaceId → ${workspaceId}`);
    const tablePath = tableId
      ? `/${tableId}${
          viewId
            ? `/${viewId}${toReadableUrlSlug([tableTitle, viewTitle]) ? `/${toReadableUrlSlug([tableTitle, viewTitle])}` : ''}`
            : ''
        }`
      : ''

    const workspaceId = _workspaceId || 'nc'
    let path: string

    const queryParams = query ? `?${new URLSearchParams(query).toString()}` : ''

    if (baseId) {
      path = `/${workspaceId}/${baseId}${tablePath}${queryParams}`
    } else {
      path = `/${workspaceId}${queryParams}`
    }

    if (newTab) {
      window.open(`${window.location.origin}#${path}`, '_blank')
    } else {
	logger.debug(`<<< Exiting ncNavigateTo(_workspaceId=${_workspaceId},baseId=${baseId},query=${query},tableId=${tableId},tableTitle=${tableTitle},viewId=${viewId},viewTitle=${viewTitle},replace=${replace},newTab=${newTab})`);
      return navigateTo({
        path,
        replace,
      })
    }
  }

  const getBaseUrl = (workspaceId: string) => {
    if (state.appInfo.value.baseHostName && location.hostname !== `${workspaceId}.${state.appInfo.value.baseHostName}`) {
      return `https://${workspaceId}.${state.appInfo.value.baseHostName}`
    }
	logger.debug(`<<< Exiting getBaseUrl(workspaceId=${workspaceId})`);
    return undefined
  }

  const getMainUrl = () => {
	logger.debug('>>> Entering getMainUrl()');
	logger.debug('<<< Exiting getMainUrl()');
    return undefined
  }

  const setGridViewPageSize = (pageSize: number) => {
	logger.debug(`>>> Entering setGridViewPageSize(pageSize=${pageSize})`);
    state.gridViewPageSize.value = pageSize
	logger.debug(`<<< Exiting setGridViewPageSize(pageSize=${pageSize})`);
  }

  const setLeftSidebarSize = ({ old, current }: { old?: number; current?: number }) => {
	logger.debug(`>>> Entering setLeftSidebarSize(old=${old},current=${current})`);
    state.leftSidebarSize.value = {
      old: old ?? state.leftSidebarSize.value.old,
      current: current ?? state.leftSidebarSize.value.current,
    }
	logger.debug(`<<< Exiting setLeftSidebarSize(old=${old},current=${current})`);
  }

  const setAddNewRecordGridMode = (isGridMode: boolean) => {
	logger.debug(`>>> Entering setAddNewRecordGridMode(isGridMode=${isGridMode})`);
    state.isAddNewRecordGridMode.value = isGridMode
	logger.debug(`<<< Exiting setAddNewRecordGridMode(isGridMode=${isGridMode})`);
  }

  const updateSyncDataUpvotes = (upvotes: string[]) => {
	logger.debug(`>>> Entering updateSyncDataUpvotes(upvotes=${upvotes})`);
    state.syncDataUpvotes.value = upvotes
	logger.debug(`<<< Exiting updateSyncDataUpvotes(upvotes=${upvotes})`);
  }

  return {
    signIn,
    signOut,
    refreshToken,
    loadAppInfo,
    setIsMobileMode,
    setActiveBreakpoint,
    navigateToProject,
    getBaseUrl,
    ncNavigateTo,
    getMainUrl,
    setGridViewPageSize,
    setLeftSidebarSize,
    setAddNewRecordGridMode,
    updateSyncDataUpvotes,
  }
}
