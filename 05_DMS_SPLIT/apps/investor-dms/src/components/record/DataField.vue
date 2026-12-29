<script setup>
// Renders one Data-tab field by type (X02 DATA_TAB_FIELDS). Card numbers are masked except last 4 (D03 §16).
import { ref, computed } from 'vue'
import { maskCard } from '@/utils/format'
import { socialHandle } from '@mh/core-ui/clients/social.js'
import { fmtMonth, thisMonth } from '@mh/core-ui/clients/dataTab.js'
import SocialIcon from '@mh/core-ui/components/SocialIcon.vue'
import DataSelect from '@mh/core-ui/components/DataSelect.vue'
// New types (docs/DATA_TAB.md, 29 Dec 2026): month (YYYY-MM, "Apr 2019"), year (4 digits), yesno (two buttons), heading (a
// sub-heading across the grid), computed (read-only text, not saved), chips (pick any number; saved as a list).
// select: DataSelect (frappe-ui Select), not the browser's own list (product owner, 29 Dec 2026). note: a worked-out line under the field; help: a hint.
// PAN: verifiable shows a Verify icon inside the input; panState 'ok' locks it with a verified badge.
const props = defineProps({ field: Object, disabled: Boolean, error: String, compact: Boolean, options: Array, verifiable: Boolean, panState: String, note: String, text: String })
const emit = defineEmits(['verify', 'pan-input'])
const model = defineModel()
const focused = ref(false)
const opts = computed(() => props.options || props.field.options || [])
const base = 'w-full rounded-4 border-outline-gray-2 bg-surface-base py-1.5 text-base text-ink-gray-8 placeholder-ink-gray-4 focus:border-outline-gray-4 focus:ring-0 disabled:bg-surface-gray-1 disabled:text-ink-gray-6'
const cls = computed(() => [base, props.error && '!border-outline-red-3', props.compact && '!py-1 !text-sm'])
// url (Social and website links): the saved link opens in a new tab; read-only, the short handle is the link
const year = new Date().getFullYear()
const yearMax = computed(() => year + (props.field.maxAhead || 0))
const monthMax = computed(() => (props.field.notFuture ? thisMonth() : undefined))
const picked = computed(() => (Array.isArray(model.value) ? model.value : model.value ? [model.value] : []))
const togglePick = (o) => { model.value = picked.value.includes(o) ? picked.value.filter((x) => x !== o) : [...picked.value, o] }
const handle = computed(() => (props.field.type === 'url' ? socialHandle(props.field.platform, model.value) : ''))
</script>
<template>
  <!-- heading: a small sub-heading across the whole grid (Father / Mother) -->
  <h4 v-if="field.type === 'heading'" class="col-span-full -mb-1 border-b border-outline-gray-1 pb-1 pt-1 text-sm font-medium text-ink-gray-8 first:pt-0" :data-heading="field.key">{{ field.label }}</h4>
  <div v-else>
    <label v-if="!compact" class="mb-1 flex items-center gap-1.5 text-sm text-ink-gray-6"><SocialIcon v-if="field.type === 'url'" :platform="field.platform" class="size-3.5 text-ink-gray-5" />{{ field.label }}<span v-if="field.required" class="text-ink-red-5"> *</span></label>
    <template v-if="field.type === 'url'">
      <a v-if="disabled && model" :href="model" target="_blank" rel="noopener noreferrer" class="flex h-[34px] items-center gap-1 text-base text-ink-gray-9 underline decoration-[color:var(--outline-gray-3)] underline-offset-2 hover:decoration-[color:var(--ink-gray-6)]" :data-testid="`social-link-${field.platform}`">{{ handle || model }}<span class="lucide-external-link size-3.5 text-ink-gray-5" /></a>
      <p v-else-if="disabled" class="flex h-[34px] items-center text-base text-ink-gray-4">—</p>
      <div v-else class="relative">
        <input v-model="model" inputmode="url" autocomplete="off" spellcheck="false" :placeholder="field.placeholder" :class="[cls, handle && 'pr-8']" :data-testid="`social-${field.platform}`" />
        <a v-if="handle" :href="model" target="_blank" rel="noopener noreferrer" class="absolute right-1.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-4 text-ink-gray-5 hover:bg-surface-gray-2 hover:text-ink-gray-8" :title="`Open ${handle}`" :aria-label="`Open ${handle} in a new tab`"><span class="lucide-external-link size-3.5" /></a>
      </div>
    </template>
    <!-- computed: read-only, worked out from the row or section; never saved -->
    <p v-else-if="field.type === 'computed'" class="flex items-center text-ink-gray-8 tabular-nums" :class="compact ? 'h-[26px] px-1 text-sm' : 'h-[34px] text-base'" data-testid="computed">{{ text || '—' }}</p>
    <!-- yesno: two buttons, because No is a real answer; clicking the chosen one again clears it -->
    <div v-else-if="field.type === 'yesno'" role="radiogroup" :aria-label="field.label" class="flex gap-1" :class="compact ? 'h-[26px]' : 'h-[34px] items-center'">
      <button v-for="o in ['Yes', 'No']" :key="o" type="button" role="radio" :aria-checked="model === o" :disabled="disabled"
        class="rounded-4 border px-3 text-sm disabled:cursor-not-allowed" :class="[compact ? 'py-0.5' : 'py-1', model === o ? 'border-outline-gray-5 bg-surface-gray-3 font-medium text-ink-gray-9' : 'border-outline-gray-2 bg-surface-base text-ink-gray-7 hover:bg-surface-gray-2', disabled && model !== o && 'opacity-50']"
        @click="model = model === o ? '' : o">{{ o }}</button>
    </div>
    <!-- month: the browser's month picker; read-only it reads "Apr 2019" -->
    <p v-else-if="field.type === 'month' && disabled" class="flex h-[34px] items-center text-base" :class="model ? 'text-ink-gray-8' : 'text-ink-gray-4'">{{ fmtMonth(model) || '—' }}</p>
    <input v-else-if="field.type === 'month'" v-model="model" type="month" :max="monthMax" :class="cls" />
    <input v-else-if="field.type === 'year'" :value="model" inputmode="numeric" maxlength="4" placeholder="YYYY" :disabled="disabled" :class="[cls, 'tabular-nums']" :aria-describedby="undefined"
      :title="`1950 to ${yearMax}`" @input="model = $event.target.value.replace(/\D/g, '').slice(0, 4)" />
    <DataSelect v-else-if="field.type === 'select'" v-model="model" :options="opts" :disabled="disabled" :compact="compact" :error="!!error" :clearable="field.clearable !== false" />
    <!-- chips: several can apply (Financial Goals); an older single value reads as one chip -->
    <div v-else-if="field.type === 'chips'" class="flex flex-wrap gap-1.5" role="group" :aria-label="field.label">
      <button v-for="o in opts" :key="o" type="button" :aria-pressed="picked.includes(o)" :disabled="disabled"
        class="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-sm disabled:cursor-not-allowed"
        :class="picked.includes(o) ? 'border-outline-gray-5 bg-surface-gray-3 font-medium text-ink-gray-9' : 'border-outline-gray-2 bg-surface-base text-ink-gray-7 hover:bg-surface-gray-2', disabled && !picked.includes(o) && 'hidden'"
        @click="togglePick(o)"><span v-if="picked.includes(o)" class="lucide-check size-3.5" aria-hidden="true" />{{ o }}</button>
      <span v-if="disabled && !picked.length" class="text-base text-ink-gray-4">—</span>
    </div>
    <textarea v-else-if="field.type === 'textarea'" v-model="model" :disabled="disabled" rows="2" :class="cls" />
    <label v-else-if="field.type === 'check'" class="flex h-[34px] items-center gap-2 text-base"><input v-model="model" type="checkbox" :disabled="disabled" class="rounded-1" /> Yes</label>
    <input v-else-if="field.type === 'card'" :value="focused ? model : maskCard(model)" :disabled="disabled" :class="cls" placeholder="Card number"
      @focus="focused = true" @blur="focused = false" @input="model = $event.target.value.replace(/\D/g, '').slice(0, 16)" />
    <div v-else-if="field.type === 'pan'" class="relative">
      <input v-model="model" :disabled="disabled || panState === 'ok'" :class="[cls, 'uppercase', verifiable && '!pr-9']" maxlength="10" placeholder="AAAAA9999A"
        @input="emit('pan-input')" />
      <span v-if="panState === 'ok'" class="lucide-badge-check absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-green-6" title="Verified on the Transaction Platform" />
      <button v-else-if="verifiable && !disabled" type="button" aria-label="Verify PAN"
        class="absolute right-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-4 text-ink-gray-6 hover:bg-surface-gray-3 hover:text-ink-gray-9"
        title="Verify PAN on the Transaction Platform" @click="emit('verify')"><span class="lucide-shield-check size-4" /></button>
    </div>
    <input v-else v-model="model" :disabled="disabled" :class="cls"
      :type="{ date: 'date', time: 'time', number: 'tel', currency: 'number', email: 'email', month: 'month' }[field.type] || 'text'"
      :min="field.type === 'currency' ? 1 : undefined" />
    <p v-if="error" class="mt-1 text-xs text-ink-red-7">{{ error }}</p>
    <p v-else-if="note && !compact" class="mt-1 text-xs text-ink-gray-6" data-testid="field-note">{{ note }}</p>
    <p v-if="!error && note && field.helpAlways && !compact" class="text-xs text-ink-gray-5">{{ field.help }}</p>
    <p v-else-if="field.help && !compact && !disabled" class="mt-1 text-xs text-ink-gray-5">{{ field.help }}</p>
    <p v-else-if="field.type === 'pan' && panState === 'ok'" class="mt-1 text-xs text-ink-green-7">Verified on the Transaction Platform</p>
    <p v-else-if="field.type === 'pan' && panState === 'nomatch'" class="mt-1 text-xs text-ink-red-7">No match found</p>
  </div>
</template>
