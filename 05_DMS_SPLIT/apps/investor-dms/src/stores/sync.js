// Handle to the server-sync client (set once in main.js). Services use flushNow() when a step must be saved
// on the server before the next one runs (e.g. a handover is written to the outbox before it is sent).
let sync = null
export function setSync(s) { sync = s }
export const flushNow = () => (sync ? sync.flushNow() : Promise.resolve(true))
export const reloadState = () => (sync ? sync.reload() : Promise.resolve(false))
