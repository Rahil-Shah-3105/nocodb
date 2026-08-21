<script lang="ts" setup>
import type { UploadChangeParam, UploadFile } from 'ant-design-vue'
import type { SourceType } from 'nocodb-sdk'

const router = useRouter()
const route = router.currentRoute

const baseStore = useBase()
const { base, sources, isSharedBase } = storeToRefs(baseStore)

const tablesStore = useTablesStore()
const { openTable } = tablesStore
const { activeTables } = storeToRefs(tablesStore)

const { files, reset } = useFileDialog()

const { $e } = useNuxtApp()

const { isUIAllowed } = useRoles()

type QuickImportTypes = 'excel' | 'json' | 'csv'

const allowedQuickImportTypes = [
  // Excel
  'application/vnd.ms-excel', // .xls
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-excel.sheet.macroenabled.12', // .xlsm
  'application/vnd.oasis.opendocument.spreadsheet', // .ods
  'application/vnd.oasis.opendocument.spreadsheet-template', // .ots

  // CSV
  'text/csv',

  // JSON
  'application/json',
  'text/json',
]

watch(files, (nextFiles) => nextFiles && onFileSelect(nextFiles), { flush: 'post' })

function onFileSelect(fileList: FileList | null) {
console.debug(`>>> Entering onFileSelect(fileList=${fileList})`);
  if (!fileList) return

  const files = Array.from(fileList).map((file) => file)

console.debug(`onFileSelect(fileList=${fileList}): files → ${files}`);
  onDrop(files)
console.debug(`<<< Exiting onFileSelect(fileList=${fileList})`);
}

function onDrop(droppedFiles: File[] | null) {
console.debug(`>>> Entering onDrop(droppedFiles=${droppedFiles})`);
  if (!droppedFiles) return

  /** we can only handle one file per drop */
  if (droppedFiles.length > 1) {
    return message.error({
      content: `Only one file can be imported at a time.`,
      duration: 2,
    })
  }

  let fileType: QuickImportTypes | null = null
  const isValid = allowedQuickImportTypes.some((type) => {
    const isAllowed = droppedFiles[0].type === type

    if (isAllowed) {
      const ext = droppedFiles[0].name.split('.').pop()
      fileType = ext === 'csv' || ext === 'json' ? ext : ('excel' as QuickImportTypes)
    }

console.debug(`onDrop(droppedFiles=${droppedFiles}): isValid → ${isValid}`);
    return isAllowed
  })

  /** Invalid file type was dropped */
  if (!isValid) {
    return message.error({
      content: 'Invalid file type',
      duration: 2,
    })
  }

  if (fileType && isValid) {
    openQuickImportDialog(fileType, droppedFiles[0])
  }
console.debug(`<<< Exiting onDrop(droppedFiles=${droppedFiles})`);
}

function openQuickImportDialog(type: QuickImportTypes, file: File) {
console.debug(`>>> Entering openQuickImportDialog(type=${type},file=${file})`);
  if (!base.value?.id) return

  $e(`a:actions:import-${type}`)

  const isOpen = ref(true)

console.debug(`openQuickImportDialog(type=${type},file=${file}): isOpen → ${isOpen}`);
  const { close, vNode } = useDialog(resolveComponent('DlgQuickImport'), {
    'modelValue': isOpen,
    'importType': type,
    'onUpdate:modelValue': closeDialog,
    'baseId': base.value.id,
    'sourceId': sources.value?.filter((source: SourceType) => source.enabled)[0].id,
  })

  vNode.value?.component?.exposed?.handleChange({
    file: {
      uid: `${type}-${file.name}-${Math.random().toString(36).substring(2)}`,
      name: file.name,
      type: file.type,
      status: 'done',
      fileName: file.name,
      lastModified: file.lastModified,
      size: file.size,
      originFileObj: file,
    },
    event: { percent: 100 },
  } as UploadChangeParam<UploadFile<File>>)

console.debug(`<<< Exiting openQuickImportDialog(type=${type},file=${file})`);
  function closeDialog() {
	console.debug('>>> Entering closeDialog()');
    isOpen.value = false

    close(1000)

    reset()
	console.debug('<<< Exiting closeDialog()');
  }
}

const hideProjectViewPage = computed(() => {
  return isSharedBase.value
})

const showEmptySkeleton = ref(true)

const showProjectViewPage = computed(() => {
  return activeTables.value.length === 0 || !!route.value.query.page || isUIAllowed('projectOverviewTab')
})

const hideEmptySkeleton = () => {
console.debug('>>> Entering hideEmptySkeleton()');
  if (!showEmptySkeleton.value) return

  nextTick(() => {
    showEmptySkeleton.value = false
  })
console.debug('<<< Exiting hideEmptySkeleton()');
}

watch(
  [
    () => isSharedBase.value,
    () => activeTables.value.length,
    () => isUIAllowed('projectOverviewTab'),
    () => route.value.query.openTable === 'true',
  ],
  ([newIsSharedBase, newActiveTablesLength, isOverviewTabVisible, newOpenTable]) => {
    // If no tables are active or if new sidebar is not enabled then return
    if (!newActiveTablesLength || !activeTables.value[0]?.base_id) {
      hideEmptySkeleton()
      return
    }

    // If page is defined or overview tab is visible then return
    if (!newIsSharedBase && isOverviewTabVisible && !newOpenTable) {
      hideEmptySkeleton()
      return
    }

    openTable(activeTables.value[0]!, true)
  },
  {
    immediate: true,
    flush: 'pre',
  },
)
</script>

<template>
  <ProjectView v-if="!hideProjectViewPage" :show-empty-skeleton="!showProjectViewPage || showEmptySkeleton" show-overview-tab />
</template>
