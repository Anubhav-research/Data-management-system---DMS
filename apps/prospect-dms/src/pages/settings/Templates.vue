<script setup>
// Settings → Templates (docs/TEMPLATES_AND_VARIABLES.md): one library for every message template of this website, for
// every channel and every place it is picked (Broadcast, 1-Many Meet messages, 1-1 meeting links, the WhatsApp and
// Emails tabs), and the variables they use. Only Admin changes them; everyone else picks a template and fills values.
// The screens are shared by both websites (@mh/core-ui/templates); each website keeps its own library (DECISION-TV-01).
import { ref, computed, nextTick } from 'vue'
import { Button, TabButtons } from 'frappe-ui'
import { useDb } from '@/stores/db'
import lib from '@/services/templates'
import { COMPANY_SENDER } from '@/services/calls'
import { fmtDate } from '@/utils/format'
import SettingsShell from '@/components/settings/SettingsShell.vue'
import TemplateLibrary from '@mh/core-ui/templates/TemplateLibrary.vue'
import VariablesTab from '@mh/core-ui/templates/VariablesTab.vue'

const db = useDb()
const tab = ref('templates')
const libRef = ref(null); const varsRef = ref(null)
const nameOf = (id) => db.userById(id)?.name || 'Admin'
const counts = computed(() => ({ t: lib.templates().length, v: lib.vars().length }))
function openNew() { if (tab.value === 'templates') libRef.value?.openNew(); else varsRef.value?.openNew() }
async function openTemplate(t) { tab.value = 'templates'; await nextTick(); libRef.value?.openTemplate(t) }
</script>
<template>
  <SettingsShell title="Templates" description="Every message template, for WhatsApp and email, and the variables they use.">
    <template #actions><Button variant="solid" icon-left="lucide-plus" :label="tab === 'templates' ? 'New template' : 'New variable'" data-testid="tpl-new" @click="openNew" /></template>
    <TabButtons v-model="tab" :options="[{ label: `Templates (${counts.t})`, value: 'templates' }, { label: `Variables (${counts.v})`, value: 'variables' }]" data-testid="tpl-tabs" />
    <TemplateLibrary v-if="tab === 'templates'" ref="libRef" :lib="lib" :name-of="nameOf" :fmt-date="fmtDate" :from="COMPANY_SENDER.email" />
    <VariablesTab v-else ref="varsRef" :lib="lib" @open-template="openTemplate" />
  </SettingsShell>
</template>
