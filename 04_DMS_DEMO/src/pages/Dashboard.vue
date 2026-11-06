<script setup>
// Dashboard: menu item exists for a stable structure, but the screen is NOT part of this release
// (DMS_01 §2.9, GEN-002). No dashboard content is invented here.
import PageHeader from '@/components/PageHeader.vue'
</script>
<template>
  <div class="flex h-full flex-col">
    <PageHeader :crumbs="[{ label: 'Dashboard' }]" />
    <div class="flex flex-1 flex-col items-center justify-center gap-3 bg-dms-header p-8 text-center">
      <div class="rounded-full bg-surface-gray-2 p-3 text-ink-gray-5"><span class="lucide-layout-dashboard size-6" /></div>
      <p class="text-lg font-medium text-ink-gray-8">Dashboard – planned for a later phase</p>
      <p class="max-w-md text-p-sm text-ink-gray-6">The DMS documentation keeps the Dashboard in the menu so the navigation stays stable, but the screen itself is not part of this release (DMS_01 §2.9). Its content will be specified separately.</p>
    </div>
  </div>
</template>
