// The meeting contract (docs/MEETINGS_CONTRACT.md): the ONLY door from a website to Zoom and Google Meet.
// Today meet-sim answers behind /meet; the real integration replaces it behind the same routes, and nothing here changes.
// Recording uploads and playback of uploaded files go to the website's OWN back end (/api/media), because a recording
// is client data (DECISION-MEET-V1-14 (default, confirm)).
//
// Every function resolves to { ok: true, ...result } or { ok: false, code, message } - it never throws.
// Codes: NO_PERMISSION, ALREADY_REGISTERED, EMAIL_ALREADY_REGISTERED, REGISTRATION_CLOSED, ITEM_LOCKED, INVALID_EMAIL, MEET_NOT_FOUND, MEET_CANCELLED, PROVIDER_DOWN,
// FILE_TOO_LARGE, UNSUPPORTED_FILE (and BAD_REQUEST for a malformed call).

/**
 * @typedef {{ ok: false, code: string, message: string }} MeetError
 * @typedef {{ meetId: string, meetingNumber: string, passcode: string, type: string, topic: string, start: number, duration: number, agenda: string, hostedBy: string, audience: string, whoCanInvite: object, schedule: object[], messages: object,
 *   status: 'scheduled'|'live'|'ended'|'cancelled', cancelReason: string|null, commonJoinLink: string, hostStartLink?: string,
 *   createdBy: string, actualStart: number|null, actualEnd: number|null, totalParticipants: number|null,
 *   peakParticipants: number|null, recordingCount: number }} BulkMeet  (hostStartLink only for Admin)
 * @typedef {{ join: number, leave: number }} Session  (epoch ms)
 * @typedef {{ id: string, mediaType: 'audio'|'video', duration: number, status: 'ready', url: string, expiresAt: number,
 *   transcript: { available: boolean, playbackId: string|null } }} Recording  (duration in seconds; contract 3.0: the transcript
 *   opens with getRecordingPlayback({ recordingId: transcript.playbackId }))
 */

export const MEET_ERROR_TEXT = {
  NO_PERMISSION: 'You do not have permission to do this.',
  ALREADY_REGISTERED: 'This person is already registered for this meet.',
  EMAIL_ALREADY_REGISTERED: 'This email is already registered for this meet. Use a different email.', // docs/MEETINGS_V3_REPORT.md
  NO_EMAIL: 'Add an email to register this person.',
  COMMON_NOT_ALLOWED: 'The common link is not allowed for this meet. Register this person with an email.',
  REGISTRATION_CLOSED: 'Registration for this meet has closed.',
  ITEM_LOCKED: 'This message has already gone out and cannot be changed.',
  INVALID_EMAIL: 'The email address is not valid.',
  MEET_NOT_FOUND: 'This meeting no longer exists.',
  MEET_CANCELLED: 'This meeting was cancelled.',
  PROVIDER_DOWN: 'The meeting service is not reachable right now. Try again in a moment.',
  LINK_NOT_READY: "Your link isn't ready. Admin has been told.", // docs/ONE_MANY_MEET_TEAM.md
  COHOST_LIMIT: 'Up to 10 employees can co-host a meet. Turn one off to choose another.', // DECISION-1M-06
  FILE_TOO_LARGE: 'The file is too large.',
  UNSUPPORTED_FILE: 'This file type is not supported.',
}

export const MEDIA_EXTENSIONS = ['m4a', 'mp3', 'aac', 'wav', 'ogg', 'amr', '3gp', 'webm', 'mp4', 'mov']
export const mediaTypeOf = (name, mime = '') => (/^video\//.test(mime) ? 'video' : /^audio\//.test(mime) ? 'audio' : ['3gp', 'webm', 'mp4', 'mov'].includes(String(name).split('.').pop().toLowerCase()) ? 'video' : 'audio')

const CHUNK = 4 * 1024 * 1024
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const onlineAgain = () => (typeof navigator === 'undefined' || navigator.onLine ? Promise.resolve() : new Promise((r) => addEventListener('online', r, { once: true })))

/**
 * @param {(method: string, path: string, body?: any, headers?: object) => Promise<{ok:boolean,status:number,data:any,down:boolean}>} call
 *   the website's caller (packages/core-ui/src/bridgeClient.js makeClient with an empty prefix): it adds who is acting
 *   (name, MHF ID, role); the website's own proxy adds its key.
 */
export function makeMeetingClient(call) {
  const go = async (method, path, body) => {
    const r = await call(method, path, body)
    if (r.ok && r.data?.ok !== false) return { ok: true, ...(r.data || {}) }
    if (r.down || !r.data?.code) return { ok: false, code: 'PROVIDER_DOWN', message: MEET_ERROR_TEXT.PROVIDER_DOWN }
    return { ok: false, code: r.data.code, message: r.data.message || MEET_ERROR_TEXT[r.data.code] || r.data.code, ...(r.data.registrationId ? { registrationId: r.data.registrationId } : {}) }
  }
  const q = (o) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(o || {})) if (v != null && v !== '') p.set(k, v); const s = p.toString(); return s ? `?${s}` : '' }
  const enc = encodeURIComponent
  const bulk = (id, rest = '') => '/meet/bulk/' + enc(id) + rest

  return {
    // ---------------------------------------------------------------- bulk meet (Zoom), docs/MEETINGS_V3_REPORT.md
    /** Prospect DMS Admin only. m: { type, topic, start, duration, hostedBy, speakers, agenda, audience, whoCanInvite,
     *  registrationClosesAt, messages, schedule, createdBy } @returns {Promise<{ok:true, meetId, hostStartLink, commonJoinLink, meetingNumber, passcode}|MeetError>} */
    createBulkMeet: (m) => go('POST', '/meet/bulk', m),
    /** Prospect DMS Admin only. changes: any field above, or recordingShared. A time change takes notice: { send, channels, subject, body }.
     *  Schedule items already due are locked (ITEM_LOCKED). @returns {Promise<{ok:true,status}|MeetError>} */
    updateBulkMeet: (meetId, changes) => go('PATCH', bulk(meetId), changes),
    /** Prospect DMS Admin only. notice: { send, channels, subject, body }. @returns {Promise<{ok:true,status}|MeetError>} */
    cancelBulkMeet: (meetId, reason, notice) => go('POST', bulk(meetId, '/cancel'), { reason, notice }),
    /** The meets whose audience reaches this website (every meet for Prospect DMS Admin). @returns {Promise<{ok:true, meets: BulkMeet[]}|MeetError>} */
    listBulkMeets: ({ from, to } = {}) => go('GET', '/meet/bulk' + q({ from, to })),
    /** externalRef = "<website>:<clientId>:<memberKey>". Only these four fields go to Zoom: never a phone number (contract 3.0).
     *  lastName may be empty. Errors include EMAIL_ALREADY_REGISTERED (no name) and REGISTRATION_CLOSED (also when 4,999 are registered).
     *  @returns {Promise<{ok:true, registrationId, joinLink}|MeetError>} */
    registerForBulkMeet: ({ meetId, firstName, lastName, email, externalRef }) => go('POST', bulk(meetId, '/registrants'), { firstName, lastName, email, externalRef }),
    /** @returns {Promise<{ok:true,status}|MeetError>} */
    cancelRegistration: ({ meetId, registrationId }) => go('POST', bulk(meetId, '/registrants/' + enc(registrationId) + '/cancel')),
    /** Whole-meeting totals, no names. @returns {Promise<{ok:true, status, actualStart, actualEnd, totalParticipants, peakParticipants}|MeetError>} */
    getBulkMeetSummary: (meetId) => go('GET', bulk(meetId, '/summary')),
    /** This website's registrations only, plus participants Zoom could not match. attendanceStatus 'processing' (empty lists) until
     *  Zoom's report is in, 60–120 s after the end (3.0). @returns {Promise<{ok:true, status, attendanceStatus, actualStart, actualEnd,
     *   registrants: {registrationId, status, sessions: Session[]}[], unmatched: {displayName, email, sessions: Session[]}[]}|MeetError>} */
    getBulkMeetAttendance: (meetId) => go('GET', bulk(meetId, '/attendance')),
    /** Who is in a running meet: { status, actualStart, now, registrants: [{ registrationId, sessions: [{ join, leave|null }] }] } (this website's people). */
    getBulkMeetLive: (meetId) => go('GET', bulk(meetId, '/live')),
    /** recordingStatus: 'processing' | 'ready' | 'none' (3.0). @returns {Promise<{ok:true, recordingStatus, recordings: Recording[]}|MeetError>} */
    getBulkMeetRecording: (meetId) => go('GET', bulk(meetId, '/recordings')),
    /** Counts only (by employee MHF ID and by schedule item), for the combined view. @returns {Promise<{ok:true}|MeetError>} */
    putBulkMeetStats: (meetId, stats) => go('PUT', bulk(meetId, '/stats'), stats),
    /** Prospect DMS Admin: both websites' counts; others: their own. @returns {Promise<{ok:true, sites: {prospect?, investor?}}|MeetError>} */
    getBulkMeetStats: (meetId) => go('GET', bulk(meetId, '/stats')),
    /** Company settings for bulk meets (working days, holidays, types, defaults). Saving: Prospect DMS Admin only. */
    getBulkSettings: () => go('GET', '/meet/settings'),
    putBulkSettings: (settings) => go('PUT', '/meet/settings', settings),
    /** This website's employees (MHF ID, name, role, reporting line; no client data). Reading: Prospect DMS Admin only. */
    putDirectory: (employees) => go('PUT', '/meet/directory', { employees }),
    getDirectory: () => go('GET', '/meet/directory'),

    // ---------------------------------------------------------------- the team: employees who join (contract 4.0, proposed; docs/ONE_MANY_MEET_TEAM.md)
    /** Prospect DMS Admin only. members: [{ mhfId, email, firstName, lastName, canCohost, site, name }] (work email; Zoom sends them nothing).
     *  Adds, or retries a failed one; one failure never stops the others. @returns {Promise<{ok:true, results: {mhfId, state: 'active'|'failed', error?}[]}|MeetError>} */
    addBulkTeam: (meetId, members) => go('POST', bulk(meetId, '/team'), { members }),
    /** Prospect DMS Admin only. @returns {Promise<{ok:true, mhfId, state, canCohost, isAlternativeHost}|MeetError>} */
    updateBulkTeamMember: (meetId, mhfId, { canCohost }) => go('PATCH', bulk(meetId, '/team/' + enc(mhfId)), { canCohost }),
    /** Prospect DMS Admin only: cancels the employee's registration. @returns {Promise<{ok:true, state: 'removed'}|MeetError>} */
    removeBulkTeamMember: (meetId, mhfId) => go('DELETE', bulk(meetId, '/team/' + enc(mhfId))),
    /** Prospect DMS Admin only: the whole team (both websites) and its history; never a join URL. @returns {Promise<{ok:true, team, history}|MeetError>} */
    getBulkTeam: (meetId) => go('GET', bulk(meetId, '/team')),
    /** The acting employee's own link (who is acting comes from the x-actor-mhf header). Read only when they press Join, never stored.
     *  Never the common link or the host link. LINK_NOT_READY while their registration failed. @returns {Promise<{ok:true, joinUrl, canCohost, isAlternativeHost}|MeetError>} */
    getMyJoinLink: (meetId) => go('GET', bulk(meetId, '/team/me')),
    /** joinedAs: 'employee' | 'cohost' (which button they pressed). @returns {Promise<{ok:true, joinedAs}|MeetError>} */
    markJoinIntent: (meetId, joinedAs) => go('POST', bulk(meetId, '/team/me/intent'), { joinedAs }),
    /** While the meet runs and after it: { [mhfId]: { firstJoin, lastLeave, minutes, sessions, role: 'cohost'|'attendee', becameCohostAt, joinedAs } },
     *  this website's employees only (Prospect DMS Admin: everyone). @returns {Promise<{ok:true, status, attendanceStatus, actualStart, members}|MeetError>} */
    getBulkTeamAttendance: (meetId) => go('GET', bulk(meetId, '/team/attendance')),

    // ---------------------------------------------------------------- 1-1 meeting (Google Meet)
    /** @returns {Promise<{ok:true, providerId, meetLink}|MeetError>} */
    /** docs/MEETINGS_V3_REPORT.md (optional): busy slots in company calendars. @returns {Promise<{ok:true,busy:{[email]:{from,to}[]}}|MeetError>} */
    getFreeBusy: ({ emails, from, to }) => go('POST', '/meet/free-busy', { emails, from, to }),
    /** V3 §13.2 demo clock: { demo, offsetMs, now }. */
    getClock: () => go('GET', '/meet/clock'),
    /** Move the shared demo clock: { to } (epoch ms) or { offsetMs }. Admin, DEMO_MODE only. */
    setClock: (body) => go('PUT', '/meet/clock', body),
    demoStartMeet: (meetId) => go('POST', `/meet/demo/meets/${enc(meetId)}/start`, {}),
    demoEndMeet: (meetId, body = {}) => go('POST', `/meet/demo/meets/${enc(meetId)}/end`, body),
    /** V3 §8.3: a test of a meet message to the Admin's own WhatsApp / email, into the simulator's Test inbox. @returns {Promise<{ok:true,id}|MeetError>} */
    sendTestMessage: ({ channel, to, subject, body, template }) => go('POST', '/meet/test-message', { channel, to, subject, body, template }),
    createOneToOneMeeting: ({ title, start, duration, organiser, internalAttendeeEmails, clientEmail, sendClientInvite }) =>
      go('POST', '/meet/one-to-one', { title, start, duration, organiser, internalAttendeeEmails, clientEmail, sendClientInvite }),
    /** changes: { title?, start?, duration?, internalAttendeeEmails?, clientEmail?, sendClientInvite? }; the link is kept. @returns {Promise<{ok:true,status,meetLink}|MeetError>} */
    updateOneToOneMeeting: (providerId, changes) => go('PATCH', `/meet/one-to-one/${enc(providerId)}`, changes),
    /** @returns {Promise<{ok:true,status}|MeetError>} */
    cancelOneToOneMeeting: (providerId) => go('POST', `/meet/one-to-one/${enc(providerId)}/cancel`),
    /** @returns {Promise<{ok:true, status, actualStart, actualEnd, participants: ({email:string}|{displayName:string}) & {sessions: Session[]}[]}|MeetError>} */
    getOneToOneAttendance: (providerId) => go('GET', `/meet/one-to-one/${enc(providerId)}/attendance`),
    /** recordingStatus: 'processing' | 'ready' | 'none' (3.0). @returns {Promise<{ok:true, recordingStatus, recordings: Recording[]}|MeetError>} */
    getOneToOneRecording: (providerId) => go('GET', `/meet/one-to-one/${enc(providerId)}/recordings`),

    // ---------------------------------------------------------------- recordings
    /**
     * Uploads a phone or computer recording to this website's own storage, in 4 MB chunks. Resumable: the same file
     * (name + size + last modified) continues where the server stopped; a dropped network waits for "online" and retries.
     * @param {{ file: File, eventId: string, clientId?: string, uploadedBy: string, duration?: number,
     *   onProgress?: (received: number, size: number) => void, signal?: AbortSignal }} o
     * @returns {Promise<{ok:true, recordingId: string, mediaType: 'audio'|'video', duration: number|null}|MeetError>}
     */
    async uploadMeetingRecording({ file, eventId, clientId, uploadedBy, duration, onProgress, signal }) {
      const fingerprint = `${file.name}|${file.size}|${file.lastModified || 0}`
      const json = async (r) => { try { return await r.json() } catch { return {} } }
      let start
      try {
        const r = await fetch('/api/media', { method: 'POST', headers: { 'content-type': 'application/json' }, signal,
          body: JSON.stringify({ name: file.name, size: file.size, mime: file.type, duration, eventId, clientId, by: uploadedBy, fingerprint }) })
        start = await json(r)
        if (!r.ok || !start.ok) return { ok: false, code: start.code || 'PROVIDER_DOWN', message: start.message || MEET_ERROR_TEXT.PROVIDER_DOWN }
      } catch (e) {
        return { ok: false, code: signal?.aborted ? 'BAD_REQUEST' : 'PROVIDER_DOWN', message: signal?.aborted ? 'Upload cancelled.' : MEET_ERROR_TEXT.PROVIDER_DOWN }
      }
      const id = start.mediaId; let received = start.received || 0; let tries = 0
      onProgress?.(received, file.size)
      while (received < file.size) {
        if (signal?.aborted) return { ok: false, code: 'BAD_REQUEST', message: 'Upload cancelled.' }
        try {
          const r = await fetch(`/api/media/${id}`, { method: 'PUT', headers: { 'x-offset': String(received), 'content-type': 'application/octet-stream' }, body: file.slice(received, received + CHUNK), signal })
          const d = await json(r)
          if (r.status === 409 && Number.isFinite(d.received)) { received = d.received; continue } // the server holds a different offset
          if (!r.ok || !d.ok) throw Object.assign(new Error(d.message || 'upload failed'), { code: d.code })
          received = d.received; tries = 0; onProgress?.(received, file.size)
        } catch (e) {
          if (signal?.aborted) return { ok: false, code: 'BAD_REQUEST', message: 'Upload cancelled.' }
          if (e.code && e.code !== 'PROVIDER_DOWN') return { ok: false, code: e.code, message: e.message }
          if (++tries > 8) return { ok: false, code: 'PROVIDER_DOWN', message: 'The upload stopped. Choose the file again to continue from where it stopped.', mediaId: id, received }
          await onlineAgain(); await sleep(Math.min(15000, 500 * 2 ** tries)) // never lose the file silently: wait and continue
        }
      }
      return { ok: true, recordingId: id, mediaType: mediaTypeOf(file.name, file.type), duration: duration || null }
    },
    /**
     * A short-lived URL for one recording. The website's service checks access (docs/MEETINGS_V3_REPORT.md) BEFORE calling this.
     * @param {{ recordingId: string, source: 'zoom'|'google'|'upload', download?: boolean }} o
     * @returns {Promise<{ok:true, url: string, expiresAt: number}|MeetError>}
     */
    async getRecordingPlayback({ recordingId, source, download }) {
      if (source !== 'upload') return go('GET', `/meet/recordings/${enc(recordingId)}/playback`)
      try {
        const r = await fetch(`/api/media/${enc(recordingId)}/playback`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ download: !!download }) })
        const d = await r.json().catch(() => ({}))
        return r.ok && d.ok ? d : { ok: false, code: d.code || 'PROVIDER_DOWN', message: d.message || MEET_ERROR_TEXT.PROVIDER_DOWN }
      } catch { return { ok: false, code: 'PROVIDER_DOWN', message: MEET_ERROR_TEXT.PROVIDER_DOWN } }
    },
  }
}
