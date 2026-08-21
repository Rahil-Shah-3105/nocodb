import type { TableType, ViewType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export interface UseExpandedFormDetachedProps {
  'isOpen'?: boolean
  'row': Row
  'state'?: Record<string, any> | null
  'meta': TableType
  'loadRow'?: boolean
  'useMetaFields'?: boolean
  'rowId'?: string
  'view'?: ViewType
  'onCancel'?: Function
  'onUpdate:modelValue'?: Function
  'maintainDefaultViewOrder'?: boolean
  'skipReload'?: boolean
  'templateMode'?: boolean
  'templateName'?: string
  'blueprintMode'?: boolean
  'newRecordSubmitBtnText'?: string
  'newRecordHeader'?: string
  'existingTemplateNames'?: string[]
  'editingTemplateId'?: string
  'blueprintParentTableId'?: string
  'breadcrumbs'?: string[]
  'createdRecord'?: (row: Row['row']) => void
}

const [setup, use] = useInjectionState(() => {
  return ref<UseExpandedFormDetachedProps[]>([])
})

export { setup as useExpandedFormDetachedProvider }

export function useExpandedFormDetached() {
logger.debug('>>> Entering useExpandedFormDetached()');
  let states = use()!

logger.debug(`useExpandedFormDetached(): states → ${states}`);
  if (!states) {
    states = setup()
  }

  const closeHook = createEventHook<void>()

logger.debug(`useExpandedFormDetached(): closeHook → ${closeHook}`);
  const index = ref(-1)

  const open = (props: UseExpandedFormDetachedProps) => {
	logger.debug(`>>> Entering open(props=${props})`);
    states.value.push(props)
    index.value = states.value.length - 1
	logger.debug(`<<< Exiting open(props=${props})`);
  }

logger.debug(`useExpandedFormDetached(): index.value → ${index.value}`);
  const close = (i?: number) => {
	logger.debug(`>>> Entering close(i=${i})`);
    states.value.splice(i || index.value, 1)
    if (index.value === i || !i) closeHook.trigger()
  }

logger.debug('<<< Exiting useExpandedFormDetached()');
  return { states, open, close, onClose: closeHook.on }
}
