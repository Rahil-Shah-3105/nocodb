<script setup lang="ts">
import type { VNodeRef } from '@vue/runtime-core'
import type { Input } from 'ant-design-vue'

const props = withDefaults(
  defineProps<{
    modelValue: string
  }>(),
  { modelValue: '' },
)

const emits = defineEmits(['update:modelValue'])

const vModel = useVModel(props, 'modelValue', emits)

const inputValue = ref('')

const inputRef = ref<typeof Input>()

const isMultiWorkspace = ref(false)

const focusInput = () => {
console.debug('>>> Entering focusInput()');
  nextTick(() => {
    inputRef.value?.focus()
  })
console.debug('<<< Exiting focusInput()');
}

const title = computed<string | string[]>({
  set(title) {
	console.debug(`>>> Entering set(title=${title})`);
    if (Array.isArray(title)) {
      if (title.length === 0 && !inputValue.value) isMultiWorkspace.value = false
      vModel.value = title.join()
    } else {
      if (title.includes(',')) isMultiWorkspace.value = true
      focusInput()
      vModel.value = title
    }
  },
  get() {
	console.debug('>>> Entering get()');
	console.debug('<<< Exiting get()');
    return isMultiWorkspace.value ? vModel.value?.split(',').filter(Boolean) ?? [] : vModel.value ?? ''
  },
})

const handleInputConfirm = () => {
console.debug('>>> Entering handleInputConfirm()');
  title.value = [...title.value, inputValue.value]
  inputValue.value = ''
}

const onKeydown = (e: KeyboardEvent) => {
console.debug(`>>> Entering onKeydown(e=${e})`);
  if (e.key === 'Backspace' && inputValue.value === '') {
    inputValue.value = (title.value as string[]).pop() as string
    title.value = [...title.value]
    e.preventDefault()
  } else if (e.key === ',') {
    e.preventDefault()
    title.value = [...title.value, inputValue.value]
    inputValue.value = ''
  }
console.debug(`<<< Exiting onKeydown(e=${e})`);
}

const inputTextEl: VNodeRef = (el) => {
console.debug(`>>> Entering inputTextEl(el=${el})`);
  ;(el as HTMLInputElement)?.focus()
}
console.debug(`<<< Exiting inputTextEl(el=${el})`);
</script>

<template>
  <div
    v-if="isMultiWorkspace"
    class="min-h-10 border-nc-border-gray-dark border-1 rounded-sm flex items-center flex-wrap p-2 gap-y-2"
    @click="focusInput"
  >
    <template v-for="(tag, index) in title" :key="tag">
      <a-tooltip v-if="tag.length > 20" closable :title="tag">
        <a-tag @close="title = title.filter((_, i) => i !== index)" @click.stop>
          {{ `${tag.slice(0, 20)}...` }}
        </a-tag>
      </a-tooltip>
      <a-tag v-else closable @close="title = title.filter((_, i) => i !== index)" @click.stop>
        {{ tag }}
      </a-tag>
    </template>
    <a-input
      ref="inputRef"
      v-model:value="inputValue"
      type="text"
      size="small"
      class="min-w-20 flex-grow !w-auto"
      @click.stop
      @blur="handleInputConfirm"
      @keyup.enter="handleInputConfirm"
      @keydown.stop="onKeydown"
    />
  </div>
  <a-input
    v-else
    ref="inputTextEl"
    v-model:value="title"
    size="large"
    hide-details
    data-testid="create-workspace-title-input"
    :placeholder="$t('labels.workspaceName')"
  />
</template>

<style scoped>
:deep(.ant-tag) {
  @apply flex items-center;
}
</style>
