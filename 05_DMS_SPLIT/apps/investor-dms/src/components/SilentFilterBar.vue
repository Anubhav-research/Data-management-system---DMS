<script setup>
// Shows when a list was opened showing only some records: from a notification (X07 NOTIFICATION_BEHAVIOUR), from
// a number, bar or row of the Dashboard (21 Nov 2026), which also says what was clicked (?from=...), or from
// Find a client (?from=Search&q=..., PROMPT_SEARCH_TAGS_DATA.md §4).
import { computed } from 'vue'
import { useRoute } from 'vue-router'
defineProps({ count: Number })
defineEmits(['clear'])
const route = useRoute()
const from = computed(() => (route.query.from ? String(route.query.from) : ''))
const searched = computed(() => (from.value === 'Search' ? String(route.query.q || '') : null))
</script>
<template>
  <div class="flex items-center gap-2 border-b bg-surface-blue-1 px-5 py-1.5 text-sm text-ink-blue-7" data-testid="silent-filter">
    <span :class="searched !== null ? 'lucide-search' : from ? 'lucide-layout-dashboard' : 'lucide-bell'" class="size-3.5 shrink-0" />
    <template v-if="searched !== null">
      <span class="min-w-0" data-testid="silent-search">Showing {{ count }} {{ count === 1 ? 'family' : 'families' }} from your search <b class="font-medium">'{{ searched }}'</b></span>
      <button class="ml-1 shrink-0 font-medium underline" data-testid="silent-show-all" @click="$emit('clear')">Show all</button>
    </template>
    <template v-else>
      <span v-if="from" class="min-w-0 truncate">From Dashboard: <b class="font-medium">{{ from }}</b> · {{ count }} record{{ count === 1 ? '' : 's' }}</span>
      <span v-else>Showing {{ count }} record(s) from a notification.</span>
      <router-link v-if="from" to="/dashboard" class="ml-2 shrink-0 font-medium underline">Back to Dashboard</router-link>
      <button class="ml-1 shrink-0 font-medium underline" @click="$emit('clear')">Remove filter</button>
    </template>
  </div>
</template>
