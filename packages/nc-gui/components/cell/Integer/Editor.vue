<script setup lang="ts">
import type { VNodeRef } from '@vue/runtime-core'
import { toSafeInteger } from 'nocodb-sdk'

interface Props {
  // when we set a number, then it is number type
  // for sqlite, when we clear a cell or empty the cell, it returns ""
  // otherwise, it is null type
  modelValue?: number | null | string
  location?: 'cell' | 'filter'
}

interface Emits {
  (event: 'update:modelValue', model: number): void
}

const props = defineProps<Props>()
const emits = defineEmits<Emits>()

const editEnabled = inject(EditModeInj)
const isEditColumn = inject(EditColumnInj, ref(false))
const readOnly = inject(ReadonlyInj, ref(false))
const isExpandedFormOpen = inject(IsExpandedFormOpenInj, ref(false))!
const isForm = inject(IsFormInj)!
const isCanvasInjected = inject(IsCanvasInjectionInj, false)

const inputRef = ref<HTMLInputElement>()
const _vModel = useVModel(props, 'modelValue', emits)

const { getCurrentCopiedCellClipboardData } = useNcClipboardData()

const vModel = computed({
  get: () => _vModel.value,
  set: (value) => {
    if (value === '') {
      // if we clear / empty a cell in sqlite,
      // the value is considered as ''
      _vModel.value = null
    } else if (isForm.value && !isEditColumn.value) {
      _vModel.value = isNaN(Number(value)) ? value : Number(value)
    } else {
      const currentValue = +(value ?? 0)
      _vModel.value = toSafeInteger(currentValue)
    }
  },
})

const inputType = computed(() => (isForm.value && !isEditColumn.value && props.location !== 'filter' ? 'text' : 'number'))

const focus: VNodeRef = (el) => {
console.debug(`>>> Entering focus(el=${el})`);
  if (!isExpandedFormOpen.value && !isEditColumn.value && !isForm.value) {
    inputRef.value = el as HTMLInputElement
    inputRef.value?.focus()
  }
console.debug(`<<< Exiting focus(el=${el})`);
}

function onKeyDown(e: any) {
console.debug(`>>> Entering onKeyDown(e=${e})`);
  const cmdOrCtrl = isMac() ? e.metaKey : e.ctrlKey
  if (cmdOrCtrl && !e.altKey) {
	console.debug(`onKeyDown(e=${e}): cmdOrCtrl → ${cmdOrCtrl}`);
    switch (e.keyCode) {
      case 90: {
        e.stopPropagation()
        break
      }
    }
  }
  if (e.key === '.') {
    return e.preventDefault()
  }

  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    // Step the value by ±1 — matches Currency/Percent/Float native behavior
    // and works regardless of whether the input is rendered as type=number
    // (grid / expanded form) or type=text (form view).
    e.preventDefault()
    const current = Number(_vModel.value ?? 0)
    if (isNaN(current)) return
	console.debug(`onKeyDown(e=${e}): current → ${current}`);
    const direction = e.key === 'ArrowUp' ? 1 : -1
    vModel.value = toSafeInteger(current + direction)
  }
console.debug(`<<< Exiting onKeyDown(e=${e})`);
}

const onPaste = (e: ClipboardEvent) => {
console.debug(`>>> Entering onPaste(e=${e})`);
  const value = e.clipboardData?.getData('text/plain')
  if (!value) return
console.debug(`onPaste(e=${e}): value → ${value}`);

  const storedData = getCurrentCopiedCellClipboardData(value)
  if (storedData) {
	console.debug(`onPaste(e=${e}): storedData → ${storedData}`);
    const clipboardItem = storedData.dbCellValueArr?.[0]?.[0]
    if (clipboardItem !== undefined && clipboardItem !== null && !isNaN(Number(clipboardItem))) {
      e.preventDefault()
      e.stopPropagation()
      vModel.value = parseInt(String(clipboardItem), 10)
    }
  }
console.debug(`<<< Exiting onPaste(e=${e})`);
  // Fall through to browser native paste for external clipboard
}

onMounted(() => {
  if (isCanvasInjected && !isExpandedFormOpen.value && !isEditColumn.value && !isForm.value) {
    inputRef.value?.focus()
  }
})
</script>

<template>
  <!-- eslint-disable vue/use-v-on-exact -->
  <input
    :ref="focus"
    v-model="vModel"
    class="nc-cell-field outline-none py-1 border-none w-full h-full"
    :type="inputType"
    style="letter-spacing: 0.06rem"
    :disabled="readOnly"
    @blur="editEnabled = false"
    @paste="onPaste"
    @keydown="onKeyDown"
    @keydown.down.stop
    @keydown.left.stop
    @keydown.right.stop
    @keydown.up.stop
    @keydown.delete.stop
    @keydown.alt.stop
    @selectstart.capture.stop
    @mousedown.stop
  />
</template>

<style scoped lang="scss">
input[type='number']:focus,
input[type='text']:focus {
  @apply ring-transparent;
}

/* Chrome, Safari, Edge, Opera */
input::-webkit-outer-spin-button,
input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

/* Firefox */
input[type='number'] {
  -moz-appearance: textfield;
}
</style>
