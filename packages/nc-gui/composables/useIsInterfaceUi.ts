const logger = NcDebug.initLogger()
/**
 * Whether this subtree renders inside an interface surface.
 *
 * The viz runtime is recognised by its data adapter (`InterfacePageDataInj`),
 * but the builder's properties panel sits outside that tree and still hosts
 * interface UI — its "Edit field" mounts the same column editor the canvas
 * header does — so it flags itself with `IsInterfaceUiInj` instead. Chrome that
 * differs between the interface and the classic data app (e.g. `NcColorPanel`
 * over the legacy picker) must honour both, or the same editor renders
 * differently depending on which affordance opened it.
 */
export function useIsInterfaceUi() {
logger.debug('>>> Entering useIsInterfaceUi()');
  const interfacePageDataApi = inject(InterfacePageDataInj, undefined)

logger.debug(`useIsInterfaceUi(): interfacePageDataApi → ${interfacePageDataApi}`);
  const isInterfaceUi = inject(IsInterfaceUiInj, ref(false))

logger.debug(`useIsInterfaceUi(): isInterfaceUi → ${isInterfaceUi}`);
logger.debug('<<< Exiting useIsInterfaceUi()');
  return computed(() => !!interfacePageDataApi || isInterfaceUi.value)
}
