<script setup>
// Shows when a list was opened from a notification with a silent filter (X07 NOTIFICATION_BEHAVIOUR).
defineProps({ count: Number })
defineEmits(['clear'])
</script>
<template>
  <div class="flex items-center gap-2 border-b bg-surface-blue-1 px-5 py-1.5 text-sm text-ink-blue-7">
    <span class="lucide-bell size-3.5" />
    Showing {{ count }} record(s) from a notification.
    <button class="ml-1 font-medium underline" @click="$emit('clear')">Remove filter</button>
  </div>
</template>
