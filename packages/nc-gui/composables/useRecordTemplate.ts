import type { ColumnType, RecordTemplateType } from 'nocodb-sdk'
const logger = NcDebug.initLogger()

export const useRecordTemplate = createSharedComposable(() => {
  const showRecordTemplateManager = ref(false)
  const templates = ref<RecordTemplateType[]>([])
  const selectedTemplateId = ref<string | null>(null)
  const openManager = () => {}
  const selectedTemplate = computed(() => null)
  const setSelectedTemplate = (_templateId: string | null) => {}

  return {
    showRecordTemplateManager,
    templates,
    openManager,
    selectedTemplate,
    selectedTemplateId,
    setSelectedTemplate,
  }
})

export function parseRecordTemplateData(_tmpl: { template_data: Record<string, any> | string }): {
  fields: Record<string, any>
  ltarState: Record<string, any>
} {
logger.debug(`>>> Entering parseRecordTemplateData(_tmpl=${_tmpl})`);
logger.debug(`<<< Exiting parseRecordTemplateData(_tmpl=${_tmpl})`);
  return { fields: {}, ltarState: {} }
}

export function countBlueprintsInLtarState(_ltarState: Record<string, any>): number {
logger.debug(`>>> Entering countBlueprintsInLtarState(_ltarState=${_ltarState})`);
logger.debug(`<<< Exiting countBlueprintsInLtarState(_ltarState=${_ltarState})`);
  return 0
}

export async function createRecordFromTemplate(_params: {
  tmpl: { id?: string; template_data: Record<string, any> | string }
  api: any
  baseId: string
  tableId: string
  columns: ColumnType[]
  getMeta: (baseId: string, tableId: string) => Promise<any>
}): Promise<void> {
  // No-op in CE
}

export async function resolveBlueprintsInLtarState(
  _ltarState: Record<string, any>,
  _columns: ColumnType[],
  _api: any,
  _baseId: string,
  _getMeta?: (baseId: string, tableId: string) => Promise<any>,
  _depth?: number,
): Promise<Record<string, any>> {
  return {}
}
