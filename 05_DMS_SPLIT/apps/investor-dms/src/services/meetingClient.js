// The meeting contract for this website (docs/MEETINGS_CONTRACT.md): the only door to Zoom and Google Meet.
// Calls go to /meet (this website's own proxy adds its key; meet-sim today, the real integration later) and, for
// uploaded recordings, to this website's own back end (/api/media). Each call says who is acting (name, MHF ID, role).
import { makeClient } from '@mh/core-ui/bridgeClient.js'
import { makeMeetingClient } from '@mh/core-ui/meet/client.js'
import { useDb } from '@/stores/db'

const client = makeMeetingClient(makeClient('', () => useDb().me))

export const {
  createBulkMeet, updateBulkMeet, cancelBulkMeet, listBulkMeets,
  registerForBulkMeet, cancelRegistration,
  getBulkMeetSummary, getBulkMeetAttendance, getBulkMeetLive, getBulkMeetRecording, putBulkMeetStats, getBulkMeetStats,
  getBulkSettings, putBulkSettings, putDirectory, getDirectory,
  addBulkTeam, updateBulkTeamMember, removeBulkTeamMember, getBulkTeam, getMyJoinLink, markJoinIntent, getBulkTeamAttendance,
  createOneToOneMeeting, updateOneToOneMeeting, cancelOneToOneMeeting, getOneToOneAttendance, getOneToOneRecording, getFreeBusy, sendTestMessage, getClock, setClock, demoStartMeet, demoEndMeet,
  uploadMeetingRecording, getRecordingPlayback,
} = client
