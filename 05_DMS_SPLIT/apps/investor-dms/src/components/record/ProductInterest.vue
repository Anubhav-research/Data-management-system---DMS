<script setup>
// Product interest on the Data tab (product owner, 29 Dec 2026): one row per group (Mutual Funds, Bonds & Deposits,
// Market & Alternatives, Insurance, Others), each product a toggle chip (aria-pressed), as the filter chips elsewhere.
// Insurance: Life · Health · General only. "Others" opens a short free-text box (member.productOther). The same file is in both websites.
import { computed } from 'vue'
import { PRODUCT_INTEREST, PRODUCT_GROUPS, PRODUCT_OTHER_MAX } from '@/data/masters'

const product = defineModel({ type: Array, default: () => [] })
const other = defineModel('other', { type: String, default: '' })
defineProps({ disabled: Boolean })

const of = (g) => PRODUCT_INTEREST.filter((p) => p.group === g)
const picked = (k) => (product.value || []).includes(k)
function toggle(k) {
  const now = new Set(product.value || [])
  now.has(k) ? now.delete(k) : now.add(k)
  product.value = PRODUCT_INTEREST.map((p) => p.key).filter((x) => now.has(x)) // always in list order
  if (k === 'pi_others' && !now.has(k)) other.value = ''
}
const count = computed(() => (product.value || []).filter((k) => PRODUCT_INTEREST.some((p) => p.key === k)).length)
</script>
<template>
  <div data-testid="product-groups">
    <p class="mb-1 flex text-sm text-ink-gray-5"><span>Tap to select. Pick as many as apply.</span><span v-if="count" class="ml-auto tabular-nums text-ink-gray-6" data-testid="product-count">{{ count }} selected</span></p>
    <div class="divide-y divide-outline-gray-1">
      <div v-for="g in PRODUCT_GROUPS" :key="g.key" class="grid gap-x-4 gap-y-2 py-2.5 last:pb-0 sm:grid-cols-[170px_1fr] sm:items-center" :data-group="g.key">
        <div class="text-sm font-medium text-ink-gray-7">{{ g.label }}</div>
        <div class="flex flex-wrap items-center gap-2">
          <button v-for="p in of(g.key)" :key="p.key" type="button" :disabled="disabled" :aria-pressed="picked(p.key)" :title="p.title"
            class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60"
            :class="picked(p.key) ? 'border-outline-gray-5 bg-surface-gray-3 font-medium text-ink-gray-9' : 'border-outline-gray-2 bg-surface-base text-ink-gray-7 hover:bg-surface-gray-2'"
            :data-product="p.key" @click="toggle(p.key)">
            <span v-if="picked(p.key)" class="lucide-check size-3.5" aria-hidden="true" />{{ p.name || p.label }}
          </button>
          <input v-if="g.key === 'other' && picked('pi_others')" v-model.trim="other" :maxlength="PRODUCT_OTHER_MAX" :disabled="disabled"
            placeholder="What? e.g. Gold, Real estate, Loans" aria-label="Other product interest"
            class="min-w-0 flex-1 rounded-4 border-outline-gray-2 bg-surface-base py-1 text-sm placeholder-ink-gray-4 sm:max-w-xs" data-testid="product-other" />
        </div>
      </div>
    </div>
  </div>
</template>
