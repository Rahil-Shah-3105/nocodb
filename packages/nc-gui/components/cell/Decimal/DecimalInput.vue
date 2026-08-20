<script lang="ts" setup>
import { composeNewDecimalValue, formatNumberWithSeparator, ncIsNaN } from 'nocodb-sdk'
import type { StyleValue } from 'vue'

interface Props {
  placeholder?: string
  inputStyle?: StyleValue
  modelValue?: number | null
  disabled?: boolean
  precision?: number
  isFocusOnMounted?: boolean
  decimalSeparator?: string
  thousandSeparator?: string | null
}

interface Emits {
  (event: 'update:modelValue', model: number): void
  (event: 'blur', model: FocusEvent): void
}

const props = defineProps<Props>()
const emits = defineEmits<Emits>()
const vModel = useVModel(props, 'modelValue', emits)

const { isMobileMode } = useGlobal()

const inputRef = templateRef('input-ref')

const { getCurrentCopiedCellClipboardData } = useNcClipboardData()

const pasteText = (target: HTMLInputElement, value: string) => {
console.debug(`>>> Entering pasteText(target=${target},value=${value})`);
  if (!value || value === '') {
    return { changed: false }
  }
  const decSep = props.decimalSeparator || '.'
  const selectionEnd = target.selectionEnd
console.debug(`pasteText(target=${target},value=${value}): decSep → ${decSep}`);
  const lastValue = target.value

  // composeNewDecimalValue only understands '.' as decimal separator,
  // so normalize to '.' before composing and convert back after
  const normalizedLast = decSep !== '.' ? lastValue.replace(new RegExp(`\\${decSep}`, 'g'), '.') : lastValue
  let normalizedNew: string
console.debug(`pasteText(target=${target},value=${value}): normalizedLast → ${normalizedLast}`);
  if (decSep !== '.') {
    // Strip dots first — they are not the decimal separator for this column
    normalizedNew = value.replace(/\./g, '')
    // Then convert column's decimal separator to dot
    normalizedNew = normalizedNew.replace(new RegExp(`\\${decSep}`, 'g'), '.')
	logger.debug(`pasteText(target=${target},value=${value}): normalizedNew → ${normalizedNew}`);
  } else {
    normalizedNew = value
  }

  let newValue = composeNewDecimalValue({
    selectionStart: target.selectionStart,
    selectionEnd: target.selectionEnd,
    lastValue: normalizedLast,
    newValue: normalizedNew,
  })

  // Convert back to the column's decimal separator
  if (decSep !== '.') {
    newValue = newValue.replace('.', decSep)
  }

  if (target.value !== newValue) {
    target.value = newValue
	logger.debug(`pasteText(target=${target},value=${value}): target.value → ${target.value}`);
  }
  if (selectionEnd || selectionEnd === 0) {
    const newCursorIndex = target.value.length - (lastValue.length - selectionEnd)
    target.setSelectionRange(newCursorIndex, newCursorIndex)
  }
	logger.debug(`pasteText(target=${target},value=${value}): target → ${target}`);
console.debug(`<<< Exiting pasteText(target=${target},value=${value})`);
}

const getFormattedModelValue = (format = true) => {
console.debug(`>>> Entering getFormattedModelValue(format=${format})`);
  if (vModel.value || vModel.value === 0) {
    const decSep = props.decimalSeparator || '.'
    let numValue: number | undefined
	console.debug(`getFormattedModelValue(format=${format}): decSep → ${decSep}`);

    if (typeof vModel.value === 'number') {
      numValue = vModel.value
	logger.debug(`getFormattedModelValue(format=${format}): numValue → ${numValue}`);
    } else if (typeof vModel.value === 'string') {
      const parsed = Number(vModel.value)
      if (!ncIsNaN(parsed)) {
		console.debug(`getFormattedModelValue(format=${format}): parsed → ${parsed}`);
        numValue = parsed
      }
    }

    if (numValue !== undefined) {
      // Idle/non-focused: apply thousand grouping and precision so the input
      // matches the readonly display (e.g. "1,234,567.89" / "1 234 567,89").
      // Focused/editing: bare number with only the decimal separator so the
      // user can type/paste cleanly.
      if (format) {
        return formatNumberWithSeparator(numValue, props.thousandSeparator ?? null, decSep, props.precision)
      }
      const result = numValue.toString()
	console.debug(`getFormattedModelValue(format=${format}): result → ${result}`);
      return decSep !== '.' ? result.replace('.', decSep) : result
    }
  }

console.debug(`<<< Exiting getFormattedModelValue(format=${format})`);
  return ''
}
const refreshVModel = (format = true) => {
console.debug(`>>> Entering refreshVModel(format=${format})`);
  if (inputRef.value && (vModel.value || vModel.value === 0)) {
    inputRef.value.value = getFormattedModelValue(format)
  }
console.debug(`<<< Exiting refreshVModel(format=${format})`);
}
const saveValue = (targetValue: string) => {
console.debug(`>>> Entering saveValue(targetValue=${targetValue})`);
  if (targetValue === '') {
    vModel.value = null
    return
  }
  const decSep = props.decimalSeparator || '.'
  // Strip everything that isn't a digit, minus, or the column's decimal separator.
console.debug(`saveValue(targetValue=${targetValue}): decSep → ${decSep}`);
  // This lets users type/paste thousand-separator chars (`,` `.` ` ` NBSP) freely;
  // they're treated as visual noise and removed before parsing.
  let cleaned = targetValue.replace(new RegExp(`[^0-9\\-\\${decSep}]`, 'g'), '')
  if (decSep !== '.') {
	console.debug(`saveValue(targetValue=${targetValue}): cleaned → ${cleaned}`);
    cleaned = cleaned.replace(new RegExp(`\\${decSep}`, 'g'), '.')
  }
  const value = Number(cleaned)
  if (ncIsNaN(value)) {
	console.debug(`saveValue(targetValue=${targetValue}): value → ${value}`);
    vModel.value = null
    return
  }
  vModel.value = value
console.debug(`<<< Exiting saveValue(targetValue=${targetValue})`);
}
let savingHandle: any
const onInputKeyUp = (e: KeyboardEvent, debounce = true) => {
console.debug(`>>> Entering onInputKeyUp(e=${e},debounce=${debounce})`);
  const target: HTMLInputElement = e.target as HTMLInputElement
  if (target) {
    // mac's double space insert period
    // not perfect, but better
    if (target.value.match(/\.\s/)?.[0]) {
      target.value = target.value.replace(/\.\s/, '')
    }
    // debounce, maybe there's some helpers in vue?
    if (savingHandle) {
      clearTimeout(savingHandle)
    }
    if (!debounce) {
      saveValue(target.value)
    } else {
      savingHandle = setTimeout(() => {
		logger.debug(`onInputKeyUp(e=${e},debounce=${debounce}): savingHandle → ${savingHandle}`);
        saveValue(target.value)
      }, 100)
    }
  }
console.debug(`<<< Exiting onInputKeyUp(e=${e},debounce=${debounce})`);
}
// Handle the arrow keys as its default behavior is to increment/decrement the value
const onInputKeyDown = (e: KeyboardEvent) => {
console.debug(`>>> Entering onInputKeyDown(e=${e})`);
  const target: HTMLInputElement = e.target as HTMLInputElement
  if (!target) {
    return
  }
  const functionKeys = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12']
  if (
    [
      'ArrowLeft',
      'ArrowRight',
      'Enter',
      'Escape',
      'Home',
      'End',
      'PageUp',
      'PageDown',
      'Delete',
      'Backspace',
      'Tab',
      ...functionKeys,
    ].includes(e.key) ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey
  ) {
	console.debug(`onInputKeyDown(e=${e}): functionKeys → ${functionKeys}`);
    return
  }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    // Step the value by ±1 — matches Currency/Percent/Float native behavior.
    // Works regardless of view (form / grid / expanded) since this input is
    // text-mode (inputmode="decimal") and never has native ↑/↓ stepping.
    e.preventDefault()
    // The template has .left/.right/.delete.stop but NOT .up/.down.stop, so
    // bubble would reach grid's row-navigation handler. Stop it here.
    e.stopPropagation()
    // Commit any in-flight typed value (debounced 100ms) before stepping,
    // so the increment is applied on top of what the user can see.
    if (savingHandle) {
      clearTimeout(savingHandle)
    }
    // Parse the current displayed value rather than vModel.value — useVModel
    // here returns a computed that reads from props, so vModel.value still
    // reflects the *old* prop until the parent re-renders. Reading the input
    // directly avoids that one-tick lag.
    const decSep = props.decimalSeparator || '.'
    const cleaned = target.value.replace(new RegExp(`[^0-9\\-\\${decSep}]`, 'g'), '')
    const rawCurrent = Number(cleaned.replace(decSep, '.') || '0')
    if (ncIsNaN(rawCurrent)) return
	console.debug(`onInputKeyDown(e=${e}): decSep → ${decSep}`);
	console.debug(`onInputKeyDown(e=${e}): cleaned → ${cleaned}`);
	console.debug(`onInputKeyDown(e=${e}): rawCurrent → ${rawCurrent}`);
    // Preserve the precision the user typed so the result doesn't gain
    // floating-point noise (e.g. 1.2345 + 1 = 2.234499999... → 2.2345).
    const decIndex = cleaned.indexOf(decSep)
    const inputPrecision = decIndex === -1 ? 0 : cleaned.length - decIndex - 1
	console.debug(`onInputKeyDown(e=${e}): decIndex → ${decIndex}`);
    const direction = e.key === 'ArrowUp' ? 1 : -1
    const newVal = Number((rawCurrent + direction).toFixed(inputPrecision))
    vModel.value = newVal
	console.debug(`onInputKeyDown(e=${e}): direction → ${direction}`);
	console.debug(`onInputKeyDown(e=${e}): newVal → ${newVal}`);
    // Update the visible input directly — refreshVModel would read the
    // (stale) vModel.value and refuse to update for this same reason.
    target.value = decSep !== '.' ? newVal.toString().replace('.', decSep) : newVal.toString()
    return
  }

  const decSep = props.decimalSeparator || '.'

  // Allow only one decimal separator
  if (e.key === decSep && target.value.includes(decSep)) {
    e.preventDefault()
    e.stopPropagation()
    return
  }

  // Minus must be unique and at the beginning of the input
  if (e.key === '-') {
    if (target.value.includes('-') || (target.selectionStart ?? 0) !== 0) {
      e.preventDefault()
      e.stopPropagation()
    }
    return
  }

  // Allow digits, the column's decimal separator, and "noise" thousand-separator
  // candidates (comma, period, space, NBSP). Noise chars are kept visually and
  // stripped at save-time — same behavior as Airtable.
  if (/^[0-9]$/.test(e.key) || e.key === decSep || /^[,. \u00A0]$/.test(e.key)) {
    return
  }

  // Block everything else
  e.preventDefault()
  e.stopPropagation()
console.debug(`<<< Exiting onInputKeyDown(e=${e})`);
}

const onInputPaste = (e: ClipboardEvent) => {
console.debug(`>>> Entering onInputPaste(e=${e})`);
  if (e.clipboardData === null || typeof e.clipboardData === 'undefined') {
    return
  }
  const target: HTMLInputElement = e.target as HTMLInputElement
  if (!target) {
    return
  }
  const value = e.clipboardData.getData('text/plain')
  if (value === null || value === '' || typeof value === 'undefined') {
	console.debug(`onInputPaste(e=${e}): value → ${value}`);
    return
  }

  // Check ncClipboardData for a stored numeric dbCellValue
  const storedData = getCurrentCopiedCellClipboardData(value)
  if (storedData) {
	console.debug(`onInputPaste(e=${e}): storedData → ${storedData}`);
    const clipboardItem = storedData.dbCellValueArr?.[0]?.[0]
    if (clipboardItem !== undefined && clipboardItem !== null && !isNaN(Number(clipboardItem))) {
      e.preventDefault()
      e.stopPropagation()
      const numValue = Number(clipboardItem)
      const decSep = props.decimalSeparator || '.'
	console.debug(`onInputPaste(e=${e}): numValue → ${numValue}`);
      // Format the number with the target's decimal separator for display
      let displayValue: string
	console.debug(`onInputPaste(e=${e}): decSep → ${decSep}`);
      if (props.precision) {
        displayValue = numValue.toFixed(props.precision)
      } else {
        displayValue = numValue.toString()
		logger.debug(`onInputPaste(e=${e}): displayValue → ${displayValue}`);
      }
      if (decSep !== '.') {
        displayValue = displayValue.replace('.', decSep)
      }
      target.value = displayValue
	logger.debug(`onInputPaste(e=${e}): target.value → ${target.value}`);
	logger.debug(`onInputPaste(e=${e}): target → ${target}`);
      target.setSelectionRange(target.value.length, target.value.length)
      saveValue(target.value)
      return
    }
  }

  // Fall through to existing text-based paste
  e.preventDefault()
  e.stopPropagation()
  pasteText(target, value)
console.debug(`<<< Exiting onInputPaste(e=${e})`);
}

const onInputBlur = (e: FocusEvent) => {
console.debug(`>>> Entering onInputBlur(e=${e})`);
  emits('blur', e)
  if (e.target) {
    const targetValue = (e.target as HTMLInputElement).value
    saveValue(targetValue)
    setTimeout(() => {
	console.debug(`onInputBlur(e=${e}): targetValue → ${targetValue}`);
      // allow for debouncing to clear first
      refreshVModel()
    }, 100)
  }
console.debug(`<<< Exiting onInputBlur(e=${e})`);
}

const onInputFocus = () => {
console.debug('>>> Entering onInputFocus()');
  refreshVModel(false)
console.debug('<<< Exiting onInputFocus()');
}

const registerEvents = (input: HTMLInputElement) => {
console.debug(`>>> Entering registerEvents(input=${input})`);
  input.addEventListener('keydown', onInputKeyDown)
  input.addEventListener('keyup', onInputKeyUp)
  input.addEventListener('paste', onInputPaste)
  input.addEventListener('blur', onInputBlur)
  input.addEventListener('focus', onInputFocus)
console.debug(`<<< Exiting registerEvents(input=${input})`);
}

const removeEvents = (input: HTMLInputElement) => {
console.debug(`>>> Entering removeEvents(input=${input})`);
  input.removeEventListener('keydown', onInputKeyDown)
  input.removeEventListener('keyup', onInputKeyUp)
  input.removeEventListener('paste', onInputPaste)
  input.removeEventListener('blur', onInputBlur)
  input.removeEventListener('focus', onInputFocus)
console.debug(`<<< Exiting removeEvents(input=${input})`);
}

const onBeforeInput = (e: InputEvent) => {
console.debug(`>>> Entering onBeforeInput(e=${e})`);
  if (!e.data || !isMobileMode.value) return // may be null for deletions etc.

  // allow digits, minus, the decimal separator, and noise thousand-separator chars
  const decSep = props.decimalSeparator || '.'
  if (!new RegExp(`^[0-9\\-\\${decSep},. \\u00A0]$`).test(e.data)) {
	console.debug(`onBeforeInput(e=${e}): decSep → ${decSep}`);
    e.preventDefault()
  }
console.debug(`<<< Exiting onBeforeInput(e=${e})`);
}

onMounted(() => {
  if (inputRef.value) {
    registerEvents(inputRef.value as HTMLInputElement)
    nextTick(() => {
      refreshVModel()
      if (props.isFocusOnMounted) {
        inputRef.value.focus()
      }
    })
  }
})

onBeforeUnmount(() => {
  if (inputRef.value) {
    removeEvents(inputRef.value as HTMLInputElement)
  }
})

watch(vModel, (newValue) => {
  if (!inputRef.value) return

  // Don't touch the input while the user is actively typing — vModel updates
  // also come from saveValue() on keyup, and overwriting would clobber input.
  if (document.activeElement === inputRef.value) return

  if (inputRef.value.value === getFormattedModelValue() || inputRef.value.value === (newValue?.toString() || '')) {
    return
  }

  if (newValue || newValue === 0) {
    // Sync DOM to the new prop value. Covers switching records in the expanded
    // form, where the same DecimalInput instance receives a new modelValue.
    refreshVModel()
  } else if (inputRef.value.value && !['.', '-'].includes(inputRef.value.value)) {
    inputRef.value.value = ''
  }
})
</script>

<template>
  <!-- eslint-disable vue/use-v-on-exact -->
  <input
    ref="input-ref"
    class="nc-cell-field outline-none rounded-md w-full"
    :placeholder="placeholder"
    style="letter-spacing: 0.06rem; height: 24px !important"
    :style="inputStyle"
    inputmode="decimal"
    :disabled="disabled"
    @keydown.enter.exact="onInputKeyUp($event, false)"
    @keydown.left.stop
    @keydown.right.stop
    @keydown.delete.stop
    @keydown.alt.stop
    @selectstart.capture.stop
    @mousedown.stop
    @beforeinput="onBeforeInput"
  />
</template>

<style scoped lang="scss">
input[type='number']:focus {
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
