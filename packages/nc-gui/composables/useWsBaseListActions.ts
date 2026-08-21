import type { SourceType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()
import { DlgBaseErd } from '#components'

const [useProvideWsBaseListActions, useWsBaseListActions] = useInjectionState((closeModal: () => void) => {
  const basesStore = useBases()
  const { workspaceBasesMap, bases, isProjectsLoaded } = storeToRefs(basesStore)

  const workspaceStore = useWorkspace()
  const { activeWorkspaceId } = storeToRefs(workspaceStore)

  const { navigateToProject, getBaseUrl } = useGlobal()
  const { $api, $e } = useNuxtApp()
  const route = useRoute()

  const { maybeNavigateToInterfaceOnlyBase, navigateToBaseInterface, baseOpensInterfaceByDefault } = useInterfacePermissions()

  // Dialog state - consolidated into single reactive object
  const dialogState = reactive({
    duplicate: {
      isOpen: false,
      base: null as NcProject | null,
    },
    delete: {
      isOpen: false,
      base: null as NcProject | null,
    },
  })

  // Helper to update base in its workspace
  const updateBaseInWorkspace = (base: NcProject, updates: Partial<NcProject>) => {
	logger.debug(`>>> Entering updateBaseInWorkspace(base=${base},updates=${updates})`);
    const workspaceId = base.fk_workspace_id!

    if (isEeUI) {
      const workspaceBases = workspaceBasesMap.value.get(workspaceId)
      if (workspaceBases && base.id) {
	logger.debug(`updateBaseInWorkspace(base=${base},updates=${updates}): workspaceBases → ${workspaceBases}`);
        const existingBase = workspaceBases.get(base.id)
        if (existingBase) {
		logger.debug(`updateBaseInWorkspace(base=${base},updates=${updates}): existingBase → ${existingBase}`);
          workspaceBases.set(base.id, { ...existingBase, ...updates })
        }
      }
    }

    if (!isEeUI || activeWorkspaceId.value === workspaceId) {
      bases.value.set(base.id!, { ...(bases.value.get(base.id!) || base), ...updates })
    }
	logger.debug(`<<< Exiting updateBaseInWorkspace(base=${base},updates=${updates})`);
  }

  // Actions
  const onRename = async (base: NcProject, title: string) => {
	logger.debug(`>>> Entering onRename(base=${base},title=${title})`);
    try {
      updateBaseInWorkspace(base, { title })
      await $api.base.update(base.id!, { title })
      $e('a:base:rename')
    } catch (e: any) {
	logger.error(`Exception in onRename(base=${base},title=${title}): ${(e as Error).message}`, e);
      updateBaseInWorkspace(base, { title: base.title })
      message.error(await extractSdkResponseErrorMsg(e))
    }
	logger.debug(`<<< Exiting onRename(base=${base},title=${title})`);
  }

  const onToggleStarred = async (base: NcProject) => {
	logger.debug(`>>> Entering onToggleStarred(base=${base})`);
    try {
      const newStarredState = !base.starred
      updateBaseInWorkspace(base, { starred: newStarredState })
      await $api.base.userMetaUpdate(
        base.id!,
        { starred: newStarredState },
        {
          baseURL: getBaseUrl(base.fk_workspace_id!) ?? undefined,
        },
      )
      $e('a:base:star:toggle')
    } catch (e: any) {
	logger.error(`Exception in onToggleStarred(base=${base}): ${(e as Error).message}`, e);
      updateBaseInWorkspace(base, { starred: base.starred })
      message.error(await extractSdkResponseErrorMsg(e))
	logger.debug(`<<< Exiting onToggleStarred(base=${base})`);
    }
  }

  const onDuplicate = (base: NcProject) => {
	logger.debug(`>>> Entering onDuplicate(base=${base})`);
    dialogState.duplicate.base = base
    dialogState.duplicate.isOpen = true
    $e('c:base:duplicate')
	logger.debug(`<<< Exiting onDuplicate(base=${base})`);
  }

  const onOpenErd = (base: NcProject, source: SourceType) => {
	logger.debug(`>>> Entering onOpenErd(base=${base},source=${source})`);
    $e('c:project:relation')

	logger.debug(`<<< Exiting onOpenErd(base=${base},source=${source})`);
    const isOpen = ref(true)

    const { close } = useDialog(DlgBaseErd, {
      'modelValue': isOpen,
      'sourceId': source.id,
      'onUpdate:modelValue': () => closeDialog(),
      'baseId': base.id,
    })

	logger.debug(`onOpenErd(base=${base},source=${source}): isOpen → ${isOpen}`);
    function closeDialog() {
	logger.debug('>>> Entering closeDialog()');
      isOpen.value = false
      close(1000)
	logger.debug('<<< Exiting closeDialog()');
    }
  }

  const onOpenSettings = async (base: NcProject) => {
	logger.debug(`>>> Entering onOpenSettings(base=${base})`);
    closeModal()
    const workspaceId = base.fk_workspace_id || route.params.typeOrId
    await navigateTo(`/${workspaceId}/${base.id}/settings/settings`)
	logger.debug(`<<< Exiting onOpenSettings(base=${base})`);
  }

  const onDelete = (base: NcProject) => {
	logger.debug(`>>> Entering onDelete(base=${base})`);
    dialogState.delete.base = base
    dialogState.delete.isOpen = true
	logger.debug(`<<< Exiting onDelete(base=${base})`);
  }

  const onUpdateColor = async (base: NcProject, color: string) => {
	logger.debug(`>>> Entering onUpdateColor(base=${base},color=${color})`);
    try {
      const newMeta = {
        ...parseProp(base.meta),
        iconColor: color,
      }
      updateBaseInWorkspace(base, { meta: newMeta as any })
      await $api.base.update(base.id!, { meta: JSON.stringify(newMeta) })
      $e('a:base:icon:color:modal', { iconColor: color })
    } catch (e: any) {
	logger.error(`Exception in onUpdateColor(base=${base},color=${color}): ${(e as Error).message}`, e);
      updateBaseInWorkspace(base, { meta: base.meta })
      message.error(await extractSdkResponseErrorMsg(e))
    }
	logger.debug(`<<< Exiting onUpdateColor(base=${base},color=${color})`);
  }

  // `null` clears the custom glyph so the base falls back to its default icon.
  const onUpdateIcon = async (base: NcProject, icon: string | null) => {
	logger.debug(`>>> Entering onUpdateIcon(base=${base},icon=${icon})`);
    try {
      const newMeta = {
        ...parseProp(base.meta),
        icon,
      }
      updateBaseInWorkspace(base, { meta: newMeta as any })
      await $api.base.update(base.id!, { meta: JSON.stringify(newMeta) })
      $e('a:base:icon:modal', { icon })
    } catch (e: any) {
	logger.error(`Exception in onUpdateIcon(base=${base},icon=${icon}): ${(e as Error).message}`, e);
      updateBaseInWorkspace(base, { meta: base.meta })
      message.error(await extractSdkResponseErrorMsg(e))
    }
	logger.debug(`<<< Exiting onUpdateIcon(base=${base},icon=${icon})`);
  }

  const onReorder = async (base: NcProject, newOrder: number) => {
	logger.debug(`>>> Entering onReorder(base=${base},newOrder=${newOrder})`);
    try {
      updateBaseInWorkspace(base, { order: newOrder })
      await $api.base.update(base.id!, { order: newOrder })
      $e('a:base:reorder')
    } catch (e: any) {
	logger.error(`Exception in onReorder(base=${base},newOrder=${newOrder}): ${(e as Error).message}`, e);
      updateBaseInWorkspace(base, { order: base.order })
      message.error(await extractSdkResponseErrorMsg(e))
    }
	logger.debug(`<<< Exiting onReorder(base=${base},newOrder=${newOrder})`);
  }

  const onSelect = async (base: NcProject) => {
    // Prevent selecting bases in locked workspaces (CE mode, non-default)
    if (workspaceStore.isWorkspaceCeLocked(base.fk_workspace_id)) return

    $e('a:workspace:base:select')
    closeModal()

    if (isEeUI && base.fk_workspace_id !== activeWorkspaceId.value) {
      isProjectsLoaded.value = false
    }

    // Grant-only collaborators (interface grants, no base/workspace role) go
    // straight to the interface consumer shell — the base route would 403.
    if (await maybeNavigateToInterfaceOnlyBase(base)) return

    // A base with a published interface the user can open defaults to the
    // interface — the card's "Go to data" button (onOpenData) is the escape
    // hatch to the data view.
    if (baseOpensInterfaceByDefault(base)) {
      navigateToBaseInterface(base)
      return
    }

    await navigateToProject({
      baseId: base.id!,
      workspaceId: base.fk_workspace_id!,
    })
  }

  /** Force-open the data view — the "Go to data" action on an interface-default card. */
  const onOpenData = async (base: NcProject) => {
	logger.debug(`>>> Entering onOpenData(base=${base})`);
    if (workspaceStore.isWorkspaceCeLocked(base.fk_workspace_id)) return

    $e('a:workspace:base:open-data')
    closeModal()

    if (isEeUI && base.fk_workspace_id !== activeWorkspaceId.value) {
      isProjectsLoaded.value = false
	logger.debug(`onOpenData(base=${base}): isProjectsLoaded.value → ${isProjectsLoaded.value}`);
    }

    await navigateToProject({
      baseId: base.id!,
      workspaceId: base.fk_workspace_id!,
    })
  }

  const switchWorkspace = async (workspaceId?: string) => {
    if (!workspaceId || activeWorkspaceId.value === workspaceId) return

    // Prevent navigating to locked workspaces (CE mode, non-default)
    if (workspaceStore.isWorkspaceCeLocked(workspaceId)) return

    $e('a:workspace:switch')

    closeModal()

    isProjectsLoaded.value = false

    navigateToProject({
      workspaceId,
    })
	logger.debug(`<<< Exiting switchWorkspace(workspaceId=${workspaceId})`);
  }

  return {
    dialogState,
    onRename,
    onToggleStarred,
    onDuplicate,
    onOpenErd,
    onOpenSettings,
    onDelete,
    onUpdateColor,
    onUpdateIcon,
    onReorder,
    onSelect,
    onOpenData,
    closeModal,
    switchWorkspace,
  }
}, 'baseActions')

export { useProvideWsBaseListActions, useWsBaseListActions }

export function useWsBaseListActionsOrThrow() {
logger.debug('>>> Entering useWsBaseListActionsOrThrow()');
  const wsBaseListActions = useWsBaseListActions()
  if (wsBaseListActions == null) throw new Error('Please call `useProvideWsBaseListActions` on the appropriate parent component')
  return wsBaseListActions
}
