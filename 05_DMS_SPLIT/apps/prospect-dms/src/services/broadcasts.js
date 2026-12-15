// Broadcasts (PROMPT_BROADCAST.md, 15 Dec 2026) for this website. The rules are in @mh/core-ui/broadcast (one copy for
// both websites); this file connects them to this website's own data, access rules and stages, so lists never mix the
// two websites.
// Prospect DMS: prospects, leads and the non-investor members of an Investor Family (never Pool, Junk or Unassigned Family).
import { useDb } from '@/stores/db'
import { createBroadcasts } from '@mh/core-ui/broadcast/service.js'
import { downline, approvalChain } from './access'
import { notify } from './notify'
import { RuleError, fullName } from './lifecycle'
import { transact } from '@/stores/sync'
import { COMPANY_SENDER } from './calls'

const bc = createBroadcasts({
  db: () => useDb(), downline, approvalChain, notify, RuleError, fullName, transact, sender: COMPANY_SENDER.wa,
  site: { label: 'Prospect DMS', stages: ['Prospect', 'Lead', 'Investor Family'], isInvestor: (m) => !!m?.investor }, // investor members belong to Investor DMS
})

export const {
  settings, saveSettings, setFailNext, scopeOf, waNumberOf, personOf,
  listById, visibleLists, canSeeList, canAddToList, canManageList, activeMembers, createList, renameList, describeList, duplicateList, deleteList,
  addPeople, removeMembers, removeFamily, listRows, listSummary, familyLists, familyChoices, previewAdd, canAddFromRecord,
  templates, templateById, pickableTemplates, saveTemplate, deleteTemplate,
  approverFor, needsApproval, requestById, openRequestOf, listRecipients, recipients, requestBroadcast, resubmitRequest, cancelRequest,
  isMyApproval, approveRequest, sendBack, rejectRequest, requestsFor, waitingForMe, dailyUse,
  sendDue, advanceMessages, receiveReply, optOut, clearOptOut, messagesOf, reportRows, reportCounts, sentRequests, followUpPending, runJobs,
  REASONS,
} = bc
