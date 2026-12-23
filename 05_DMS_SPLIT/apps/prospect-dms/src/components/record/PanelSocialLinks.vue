<script setup>
// Right panel (PROMPT_SEARCH_TAGS_DATA.md §3): one small icon per link the person has, each opening it in a new tab;
// hovering shows the handle. Nothing at all when the person has no link. A dt/dd pair, for the panel's <dl> grids.
import { computed } from 'vue'
import { Tooltip } from 'frappe-ui'
import { socialLinksOf } from '@mh/core-ui/clients/social.js'
import SocialIcon from '@mh/core-ui/components/SocialIcon.vue'

const props = defineProps({ member: Object })
const links = computed(() => socialLinksOf(props.member))
</script>
<template>
  <template v-if="links.length">
    <dt class="text-ink-gray-6">Links</dt>
    <dd class="flex flex-wrap justify-end gap-1" data-testid="panel-social">
      <Tooltip v-for="l in links" :key="l.key" :text="`${l.label}: ${l.handle}`">
        <a :href="l.url" target="_blank" rel="noopener noreferrer" class="flex size-7 items-center justify-center rounded-4 text-ink-gray-6 hover:bg-surface-gray-2 hover:text-ink-gray-9" :aria-label="`${l.label}: ${l.handle} (opens in a new tab)`" :data-platform="l.key">
          <SocialIcon :platform="l.key" class="size-4" />
        </a>
      </Tooltip>
    </dd>
  </template>
</template>
