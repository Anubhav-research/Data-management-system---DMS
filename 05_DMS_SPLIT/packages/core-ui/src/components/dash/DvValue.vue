<script setup>
// A number with its unit one step lighter (prompt §5.2): ₹10.6 Cr · 56.5 % · 6 h 49 m. Tabular figures.
import { computed } from 'vue'
import { parts } from '../../dash/v2.js'
const props = defineProps({ value: [Number, String], fmt: String })
const list = computed(() => parts(props.value, props.fmt))
</script>
<template>
  <span class="dv-num whitespace-nowrap"><template v-for="(p, i) in list" :key="i"><span v-if="p.unit" class="font-normal" style="color: var(--dv-muted); font-size: 0.62em; letter-spacing: 0">{{ p.t }}</span><template v-else>{{ p.t }}</template></template></span>
</template>
