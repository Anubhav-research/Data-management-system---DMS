<script setup>
// One headline number with its label (and an optional link to the list it comes from, so it can be checked).
defineProps({ label: String, value: [Number, String], sub: String, to: [String, Object], testid: String })
</script>
<template>
  <component :is="to ? 'router-link' : 'div'" :to="to" class="block rounded-6 border bg-surface-base p-4" :class="to && 'hover:border-outline-gray-3'" :data-testid="testid">
    <div class="text-sm text-ink-gray-6">{{ label }}</div>
    <div class="mt-1.5 text-3xl font-semibold text-ink-gray-9 tabular" data-value>{{ typeof value === 'number' ? value.toLocaleString('en-IN') : value }}</div>
    <div v-if="sub" class="mt-1 text-xs text-ink-gray-5">{{ sub }}</div>
  </component>
</template>
