// Meeting transcripts (Meetings V4 §3.3): Zoom gives a WebVTT file (.vtt); Google's transcript arrives as plain text.
// parseTranscript turns either into lines { at: seconds from the start | null, speaker, text }. Pure code.

const toSec = (h, m, s) => Number(h || 0) * 3600 + Number(m) * 60 + Number(String(s).replace(',', '.'))
const CUE = /^(?:(\d+):)?(\d{1,2}):(\d{2}(?:[.,]\d+)?)\s+-->\s+/

export function parseTranscript(raw) {
  const text = String(raw || '').replace(/\r\n?/g, '\n').replace(/^﻿/, '')
  if (!/^WEBVTT/.test(text.trim())) {
    // plain text: one line per spoken line, "Name: words" when the speaker is given
    return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const m = /^([^:]{1,40}):\s+(.*)$/.exec(l); return { at: null, speaker: m ? m[1] : '', text: m ? m[2] : l } })
  }
  const out = []
  for (const block of text.split(/\n{2,}/)) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
    const i = lines.findIndex((l) => CUE.test(l)); if (i < 0) continue
    const [, h, m, s] = CUE.exec(lines[i])
    const words = lines.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').trim(); if (!words) continue
    const v = /^<v\s+([^>]+)>/.exec(lines.slice(i + 1).join(' '))
    const named = /^([^:]{1,40}):\s+(.*)$/.exec(words)
    out.push({ at: toSec(h, m, s), speaker: v ? v[1].trim() : named ? named[1] : '', text: v ? words : named ? named[2] : words })
  }
  return out
}

/** "0:42" or "1:02:05" from seconds. */
export const stamp = (sec) => { if (sec == null) return ''; const s = Math.floor(sec); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const r = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}` }
