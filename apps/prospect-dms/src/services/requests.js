// Requests (docs/REQUESTS.md): every approval request of this website in one list - data changes, New Prospect and
// Group Member (services/approvals.js) and adding people to a broadcast list "With approval" (services/broadcasts.js).
// The rules are in @mh/core-ui/requests (one copy for both websites); each action calls the store's own functions.
// The background job sends the 2- and 3-day reminders of data change, New Prospect and Group Member requests
// (broadcast list requests have their own, in the broadcasts job).
import { useDb } from '@/stores/db'
import { transact } from '@/stores/sync'
import { createRequests } from '@mh/core-ui/requests/index.js'
import { approvalAdapter, broadcastAdapter } from '@mh/core-ui/requests/adapters.js'
import { approve, reject, recall as recallApproval, moveOn as moveOnApproval, approvalRemindersDue, remindApprovers } from './approvals'
import { approveAdd, rejectAdd, recallAdd, moveOnAdd, listById } from './broadcasts'
import { clientName, fullName } from './lifecycle'

const db = () => useDb()
const R = createRequests({
  meId: () => db().sessionUserId,
  userById: (id) => db().userById(id),
  adapters: [
    approvalAdapter({ db, clientName, fullName, actions: { approve, reject, recall: recallApproval, moveOn: moveOnApproval } }),
    broadcastAdapter({ db, bc: { approveAdd, rejectAdd, recallAdd, moveOnAdd, listById } }),
  ],
})

export const {
  all, byId, canView, reachedBy, isMyTurn, canRecall, canMoveOn, whereNow, myDecision,
  waitingForMe, decidedByMe, myRequests, stuckForAdmin, countWaitingForMe,
  decide, decideMany, recall, moveOn,
} = R

/** The views of the Requests page for the signed-in person (§4): who decides sees Waiting for me and Decided by me;
 *  who makes requests sees My requests (Admin's own changes need no approval); Admin also sees Stuck. */
export function viewsFor(role) {
  const decides = ['TL', 'VP', 'President', 'Admin'].includes(role)
  return [
    ...(decides ? [{ key: 'waiting', label: 'Waiting for me' }, { key: 'decided', label: 'Decided by me' }] : []),
    ...(role !== 'Admin' ? [{ key: 'mine', label: 'My requests' }] : []),
    ...(role === 'Admin' ? [{ key: 'stuck', label: 'Stuck' }] : []),
  ]
}
export function listOf(view) {
  if (view === 'waiting') return waitingForMe()
  if (view === 'decided') return decidedByMe()
  if (view === 'mine') return myRequests()
  if (view === 'stuck') return stuckForAdmin()
  return []
}

/** Background job: reminders at 2 and 3 days at one level. Takes the save lock only when one is due. */
export async function runRequestJobs() {
  if (!approvalRemindersDue()) return 0
  return transact(() => remindApprovers())
}
