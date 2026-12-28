// Broadcasts (docs/BROADCAST_V2.md, 15 Dec 2026) for this website. The rules are in @mh/core-ui/broadcast (one copy for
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
import templatesLib from './templates'

const bc = createBroadcasts({
  db: () => useDb(), downline, approvalChain, notify, RuleError, fullName, transact, sender: COMPANY_SENDER, templates: templatesLib, // Settings → Templates
  site: { label: 'Prospect DMS', stages: ['Prospect', 'Lead', 'Investor Family'], isInvestor: (m) => !!m?.investor }, // investor members belong to Investor DMS
})

export const {
  settings, saveSettings, setFailNext, scopeOf, waNumberOf, emailOf, waNumbersOf, emailsOf, contactChoices, personOf, facts, leaveReason,
  listById, visibleLists, canSeeList, canAddToList, canManageList, canCreateList, canSend, activeMembers, liveMembers,
  createList, editList, renameList, describeList, setAddMode, duplicateList, deleteList,
  addPeople, removeMembers, removeFamily, canRemoveRow, changeMemberTo, memberChoices, listRows, listSummary, familyLists, familyChoices, previewAdd, canAddFromRecord, needsApproval, firstApprover,
  addRequestById, addRequestsFor, addRequestPeople, approveAdd, rejectAdd, recallAdd, moveOnAdd, isMyAddTurn, currentStep, waitingForMe,
  templates, templateById, pickableTemplates, pickable, hasEmail, pairOf, joinedOf, valuesProblem, displayValues, testKey, contextFor,
  requestById, scheduledOf, sendPlan, sendBroadcast, cancelBroadcast, dailyUse, scheduledBroadcasts,
  undoBroadcast, holdingBroadcasts, saveDraft, drafts, deleteDraft, draftProblems, sendTestToMe, myTests, isTested, templateUsage, versionOf,
  sendDue, advanceMessages, receiveReply, messagesOf, reportRows, reportCounts, sentRequests, followUpAdds, cleanMembers, runJobs,
  REASONS,
} = bc
