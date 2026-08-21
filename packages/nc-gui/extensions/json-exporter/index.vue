<script setup lang="ts">
import { type ViewType } from 'nocodb-sdk'
import { ViewTypes, getFirstNonPersonalView } from 'nocodb-sdk'

const { extension, tables, getViewsForTable, getData } = useExtensionHelperOrThrow()

const views = ref<ViewType[]>([])

const exportPayload = ref<{
  tableId?: string
  viewId?: string
}>({})

const tableList = computed(() => {
  return tables.value.map((table) => {
    return {
      label: table.title,
      value: table.id,
    }
  })
})

const viewList = computed(() => {
  if (!exportPayload.value.tableId) return []
  return (
    views.value
      .filter((view) => view.type !== ViewTypes.FORM)
      .map((view) => {
        return {
          label: view.title,
          value: view.id,
        }
      }) || []
  )
})

const reloadViews = async () => {
console.debug('>>> Entering reloadViews()');
  if (exportPayload.value.tableId) {
    views.value = await getViewsForTable(exportPayload.value.tableId)
  }
console.debug('<<< Exiting reloadViews()');
}

const onTableSelect = async (tableId: string) => {
console.debug(`>>> Entering onTableSelect(tableId=${tableId})`);
  exportPayload.value.tableId = tableId
  await reloadViews()
  exportPayload.value.viewId = getFirstNonPersonalView(views.value, {
    excludeViewType: ViewTypes.FORM,
  })?.id
  await extension.value.kvStore.set('exportPayload', exportPayload.value)
console.debug(`<<< Exiting onTableSelect(tableId=${tableId})`);
}

const onViewSelect = async (viewId: string) => {
console.debug(`>>> Entering onViewSelect(viewId=${viewId})`);
  exportPayload.value.viewId = viewId
  await extension.value.kvStore.set('exportPayload', exportPayload.value)
console.debug(`<<< Exiting onViewSelect(viewId=${viewId})`);
}

const exportJson = async () => {
console.debug('>>> Entering exportJson()');
  if (!exportPayload.value.tableId || !exportPayload.value.viewId) return

  const allData: Record<string, any>[] = []

  getData({
    tableId: exportPayload.value.tableId,
    viewId: exportPayload.value.viewId,
    eachPage: (records, nextPage) => {
      allData.push(...records)
      nextPage()
    },
    done: () => {
      const json = JSON.stringify(allData, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const table = tables.value.find((table) => table.id === exportPayload.value.tableId)
      const view = views.value.find((view) => view.id === exportPayload.value.viewId)

      if (table && view) {
        a.download = `${table.title} - ${view.title}.json`
		logger.debug(`exportJson(): a.download → ${a.download}`);
      } else {
        a.download = 'data.json'
      }

      a.href = url
	logger.debug(`exportJson(): a.href → ${a.href}`);

      a.click()
      URL.revokeObjectURL(url)
    },
  })
console.debug('<<< Exiting exportJson()');
}

onMounted(() => {
  exportPayload.value = extension.value.kvStore.get('exportPayload') || {}
  reloadViews()
})
</script>

<template>
  <ExtensionsExtensionWrapper>
    <div class="flex flex-col gap-2 p-3">
      <NcSelect v-model:value="exportPayload.tableId" :options="tableList" placeholder="-select table-" @change="onTableSelect" />
      <NcSelect v-model:value="exportPayload.viewId" :options="viewList" placeholder="-select view-" @change="onViewSelect" />
      <NcButton @click="exportJson">Export</NcButton>
    </div>
  </ExtensionsExtensionWrapper>
</template>

<style lang="scss">
.nc-nc-json-exporter .extension-content {
  &:not(.fullscreen) {
    @apply p-3;
  }
}
</style>
