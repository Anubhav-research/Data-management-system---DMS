<script setup>
// A dropdown for the Data tab (product owner, 29 Dec 2026: the browser's own lists looked poor): frappe-ui Select, whose
// menu opens below the field in the app's style. In the data an empty value is '' (Select's is null). A saved value that
// is no longer in the list (older data) still shows and stays picked. "Clear" at the foot of the menu empties it.
import { computed } from 'vue'
import { Select } from 'frappe-ui'

const props = defineProps({
  options: { type: Array, default: () => [] },
  placeholder: { type: String, default: 'Select' },
  disabled: Boolean,
  compact: Boolean,
  error: Boolean,
  clearable: { type: Boolean, default: true },
})
const model = defineModel({ type: [String, Number], default: '' })
const opts = computed(() => {
  const o = props.options.map((x) => (typeof x === 'object' ? x : { label: String(x), value: x }))
  if (model.value !== '' && model.value != null && !o.some((x) => x.value === model.value)) o.push({ label: String(model.value), value: model.value })
  return o
})
const set = (v) => { model.value = v ?? '' }
</script>
<template>
  <Select :model-value="model === '' || model == null ? null : model" :options="opts" :placeholder="disabled ? '—' : placeholder" :disabled="disabled"
    variant="outline" :size="compact ? 'sm' : 'md'" side="bottom" align="start" :offset="4"
    class="w-full min-w-0" :class="[compact ? '!min-h-[28px] !text-sm' : '!min-h-[34px]', error && '!border-outline-red-3', 'data-[disabled]:!text-ink-gray-8']"
    @update:model-value="set">
    <template v-if="clearable && model !== '' && model != null && !disabled" #footer="{ close }">
      <button type="button" class="flex w-full items-center gap-2 rounded-4 px-2 py-1.5 text-left text-sm text-ink-gray-6 hover:bg-surface-gray-2 hover:text-ink-gray-9" data-testid="select-clear" @click="set(''); close()">
        <span class="lucide-x size-3.5" aria-hidden="true" />Clear
      </button>
    </template>
  </Select>
</template>
