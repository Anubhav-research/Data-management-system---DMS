<script setup>
// Find a client: the results list (docs/SEARCH_TAGS_DATA.md), used by both websites' search field.
// Only draws what it is given: the options (recent searches, or result rows grouped by section with "Show all n in …").
import { Badge } from 'frappe-ui'
import { markParts } from '../clients/search.js'
import TagDots from './TagDots.vue'

defineProps({
  options: { type: Array, default: () => [] }, // [{ type: 'recent' | 'row' | 'all', id, text?, row?, group?, first? }]
  query: { type: String, default: '' },
  active: { type: Number, default: -1 },
  state: { type: String, default: 'results' }, // 'recent' | 'short' | 'results' | 'none'
  hints: { type: Boolean, default: true }, // the keyboard line (not on phones)
})
defineEmits(['choose', 'hover', 'clear-recent'])
const KEYS = [{ keys: ['↑', '↓'], does: 'to move' }, { keys: ['Enter'], does: 'to open' }, { keys: ['Esc'], does: 'to close' }]
</script>
<template>
  <div class="text-base" data-testid="find-results">
    <!-- recent searches (field empty) -->
    <template v-if="state === 'recent'">
      <div v-if="options.length" class="flex items-center justify-between px-3 pb-1 pt-2.5">
        <span class="text-sm font-medium text-ink-gray-5">Recent searches</span>
        <button class="text-sm text-ink-gray-5 hover:text-ink-gray-8" data-testid="find-recent-clear" @click="$emit('clear-recent')">Clear</button>
      </div>
      <div v-else class="px-3 py-4 text-p-sm text-ink-gray-5" data-testid="find-empty-hint">Type a name, Client ID, Family ID or mobile number.</div>
    </template>
    <div v-else-if="state === 'short'" class="px-3 py-4 text-p-sm text-ink-gray-5">Type at least 2 letters, or 4 digits of a mobile number.</div>
    <div v-else-if="state === 'none'" class="px-3 py-4 text-p-sm text-ink-gray-6" data-testid="find-none">
      No client found for '<span class="font-medium text-ink-gray-8">{{ query }}</span>'. Check the spelling or try the mobile number.
    </div>

    <div role="listbox" class="p-1.5">
      <template v-for="(o, i) in options" :key="o.id">
        <div v-if="o.first" class="flex items-center gap-2 px-2 pb-1 pt-2.5 text-sm font-medium text-ink-gray-5" :data-testid="`find-group-${o.group.stage}`">
          {{ o.group.label }}<span class="tabular text-ink-gray-4">{{ o.group.count }}</span>
        </div>
        <button :id="`find-opt-${i}`" type="button" role="option" :aria-selected="i === active"
          class="flex w-full items-center gap-2.5 rounded-4 px-2 text-left"
          :class="[i === active ? 'bg-surface-gray-3' : 'hover:bg-surface-gray-2', o.type === 'row' ? 'py-1.5' : 'h-8']"
          :data-testid="o.type === 'row' ? 'find-row' : o.type === 'all' ? `find-all-${o.group.stage}` : 'find-recent'"
          @mousemove="$emit('hover', i)" @mousedown.prevent @click="$emit('choose', o)">
          <!-- a recent search -->
          <template v-if="o.type === 'recent'">
            <span class="lucide-history size-4 shrink-0 text-ink-gray-5" />
            <span class="min-w-0 flex-1 truncate text-ink-gray-8">{{ o.text }}</span>
          </template>
          <!-- Show all n in Leads -->
          <template v-else-if="o.type === 'all'">
            <span class="lucide-list size-4 shrink-0 text-ink-gray-5" />
            <span class="flex-1 text-ink-gray-7">Show all {{ o.group.count }} in {{ o.group.label }}</span>
            <span class="lucide-arrow-right size-4 shrink-0 text-ink-gray-5" />
          </template>
          <!-- a person -->
          <template v-else>
            <div class="min-w-0 flex-1">
              <div class="flex min-w-0 items-center gap-1.5 leading-5">
                <span class="min-w-0 truncate text-ink-gray-9" data-testid="find-row-name"><template v-for="(p, k) in markParts(o.row.name, query, o.row.matchedOn === 'name' ? 'name' : '')" :key="k"><b v-if="p.hit" class="font-semibold">{{ p.text }}</b><template v-else>{{ p.text }}</template></template></span>
                <span class="shrink-0 text-ink-gray-5">· {{ o.row.relation }}</span>
                <TagDots v-if="o.row.tags?.length" :tags="o.row.tags" />
                <span v-if="o.row.investor" class="shrink-0 rounded-4 border border-outline-green-3 bg-surface-green-1 px-1 text-2xs font-semibold text-ink-green-7" data-testid="find-row-investor">INVESTOR</span>
              </div>
              <div class="flex min-w-0 items-center gap-1.5 text-sm leading-5 text-ink-gray-5" data-testid="find-row-family">
                <span class="min-w-0 truncate" :title="`${o.row.groupWord} of ${o.row.familyName}`">{{ o.row.groupWord }} of {{ o.row.familyName }}</span>
                <span v-if="o.row.groupIdText" class="shrink-0 tabular" data-testid="find-row-group">· <b v-if="o.row.matchedOn === 'familyNo'" class="font-semibold text-ink-gray-8">{{ o.row.groupIdText }}</b><template v-else><template v-for="(p, k) in markParts(o.row.groupIdText, query, o.row.matchedOn === 'groupId' ? 'groupId' : '')" :key="k"><b v-if="p.hit" class="font-semibold text-ink-gray-8">{{ p.text }}</b><template v-else>{{ p.text }}</template></template></template></span>
              </div>
              <div v-if="o.row.referredBy" class="text-sm leading-5 text-ink-gray-6" data-testid="find-row-match">Referred by <b class="font-semibold tabular text-ink-gray-8">{{ o.row.referredBy }}</b></div>
              <div v-else-if="o.row.matchedOn === 'oldId' && o.row.oldId" class="text-sm tabular leading-5 text-ink-gray-6" data-testid="find-row-match">Old ID <template v-for="(p, k) in markParts(o.row.oldId, query, 'oldId')" :key="k"><b v-if="p.hit" class="font-semibold text-ink-gray-8">{{ p.text }}</b><template v-else>{{ p.text }}</template></template><span v-if="o.row.personId"> · now {{ o.row.personId }}</span></div>
              <div v-else-if="o.row.matchedOn === 'clientId' && o.row.personId" class="text-sm tabular leading-5 text-ink-gray-6" data-testid="find-row-match">{{ o.row.personLabel }} <template v-for="(p, k) in markParts(o.row.personId, query, 'clientId')" :key="k"><b v-if="p.hit" class="font-semibold text-ink-gray-8">{{ p.text }}</b><template v-else>{{ p.text }}</template></template></div>
            </div>
            <div class="flex shrink-0 flex-col items-end gap-0.5">
              <Badge :label="o.row.section.pill" :theme="o.row.section.theme" size="sm" data-testid="find-row-section" />
              <span v-if="o.row.mobile" class="text-xs tabular" :class="o.row.matchedOn === 'mobile' ? 'font-medium text-ink-gray-8' : 'text-ink-gray-5'" data-testid="find-row-mobile">{{ o.row.mobile }}</span>
              <span v-if="o.row.owner" class="flex items-center gap-1 text-xs text-ink-gray-5" data-testid="find-row-owner"><span class="lucide-user-round size-3" />{{ o.row.owner }}</span>
            </div>
          </template>
        </button>
      </template>
    </div>

    <div v-if="hints && options.length && state !== 'recent'" class="flex items-center gap-3 border-t px-3 py-1.5 text-xs text-ink-gray-5">
      <span v-for="k in KEYS" :key="k.does"><kbd v-for="x in k.keys" :key="x" class="mr-0.5 rounded-sm border border-outline-gray-2 bg-surface-gray-1 px-1 font-sans text-2xs text-ink-gray-6">{{ x }}</kbd> {{ k.does }}</span>
    </div>
  </div>
</template>
