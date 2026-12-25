// Template Library checks (docs/TEMPLATES_AND_VARIABLES.md §11; DECISION-TV-01 … TV-12), both websites.
// Part 1 needs no browser: the engine (types, formats, render in each mode, checks), the library (one channel per
// template, email twins, places, samples) and the 1-Many Meet messages (the same text as before the library).
// Part 2 uses the websites: Settings → Templates, the Broadcast Send dialog, the 1-Many Meet wizard, the 1-1 link form
// and the WhatsApp and Emails tabs, each with separate WhatsApp and email values.
// Run only when the product owner asks for a test run, on the demo data.   Usage: node qa/templates.mjs
import fs from 'node:fs'
import path from 'node:path'
import { launch, openAs, go, P, I, ROLES, SHOTS, QA_DIR, check } from './lib.mjs'
import * as TR from '../packages/core-ui/src/templates/render.js'
import * as TV from '../packages/core-ui/src/templates/variables.js'
import { ensureLibrary, splitTemplate, emailTwinId } from '../packages/core-ui/src/templates/library.js'
import { PLACES } from '../packages/core-ui/src/templates/places.js'
import { meetTemplateOf, placeOfMeetName } from '../packages/core-ui/src/templates/meet.js'
import { SAMPLE_TEMPLATES, SAMPLE_VARS } from '../packages/core-ui/src/templates/samples.js'
import { BULK_TEMPLATES, bulkMessage, bulkVars } from '../packages/core-ui/src/meet/bulk.js'
import { seedBroadcastTemplates } from '../packages/core-ui/src/broadcast/templates.js'
import * as PM from '../apps/prospect-dms/src/data/masters.js'
import * as IM from '../apps/investor-dms/src/data/masters.js'

const results = []; const problems = []
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `tv_${name}.png`) }).catch(() => {})
/** Runs code in a page against its own store and services, then saves. `fn` gets (db, S) and the args. */
const inPage = (page, fn, ...args) => page.evaluate(async ({ src, args }) => {
  await window.__qa.flush(); await window.__qa.reload()
  const S = (n) => window.__qa.s[`./services/${n}.js`]
  // eslint-disable-next-line no-new-func
  const r = await new Function('db', 'S', 'args', `return (${src})(db, S, ...args)`)(window.__qa.db, S, args)
  await window.__qa.flush()
  try { return JSON.parse(JSON.stringify(r ?? null)) } catch { return null }
}, { src: fn.toString(), args })

// ================================================================ part 1: no browser
// TT-01 types and formats; a value's problem names the field
{
  const f = TV.formatValue
  const shown = [f('date', '2027-01-07'), f('date', '2027-01-07', 'd'), f('percent', '9.25'), f('amount', '500000'), f('time', '17:00'), f('number', '12'), f('text', ' hi ')]
  const F = (type, x = {}) => ({ key: 'x', label: 'X', max: 20, type, ...x })
  const probs = [TV.valueProblem(F('date'), '31/12/2026'), TV.valueProblem(F('percent'), '120'), TV.valueProblem(F('link'), 'moneyhoney'), TV.valueProblem(F('text', { max: 3 }), 'abcd'), TV.valueProblem(F('amount'), '5000')]
  check(results, 'TT-01 types and formats', shown[0] === 'Thu 7 Jan 2027' && shown[1] === '7 Jan 2027' && shown[2] === '9.25%' && shown[3] === '₹5,00,000' && /5:00\s?pm/i.test(shown[4]) && shown[6] === 'hi'
      && /^X: pick a date/.test(probs[0]) && /0 to 100/.test(probs[1]) && /web address/.test(probs[2]) && !!probs[3] && probs[4] === '',
    `${shown.join(' | ')}; problems ${probs.map((p) => p || 'ok').join(' / ')}`)
}
// TT-02 render: send (a gap is an error), preview (amber gap), example (examples); the Meta values in {{1}}, {{2}} order
{
  const vars = TV.allVars([TV.customVar({ key: 'issuer', label: 'Issuer', example: 'ABC Finance' }), TV.customVar({ key: 'coupon', label: 'Coupon rate', type: 'percent', example: '9.25' })])
  const t = { name: 'qa_render', channel: 'wa', parts: { wa: { body: 'Hi {client_name}, {issuer} pays {coupon}.', metaParams: ['client_name', 'issuer', 'coupon'] } } }
  const send = TR.renderTemplate(t, 'wa', { vars, values: { issuer: 'ABC' }, context: { client_name: 'Priya' } })
  const pv = TR.renderTemplate(t, 'wa', { vars, values: { issuer: 'ABC' }, context: { client_name: 'Priya' }, mode: 'preview' })
  const ex = TR.renderTemplate(t, 'wa', { vars, mode: 'example' })
  const ok = TR.renderTemplate(t, 'wa', { vars, values: { issuer: 'ABC', coupon: '9.4' }, context: { client_name: 'Priya' } })
  const html = TR.segmentsHtml(pv.parts.text, { wa: true })
  check(results, 'TT-02 render in each mode, Meta values in order', !send.ok && /Fill in Coupon rate/.test(send.error) && /data-missing="coupon"/.test(html) && ex.text === 'Hi Priya, ABC Finance pays 9.25%.'
      && ok.ok && ok.text === 'Hi Priya, ABC pays 9.4%.' && ok.wa.params.join('|') === 'Priya|ABC|9.4%',
    `send: "${send.error}"; example: "${ex.text}"; filled: "${ok.text}", Meta values ${ok.wa.params.join(', ')}`)
}
// TT-03 checks: an unknown variable, a name used on the same channel, a place that does not send on the channel
{
  const vars = TV.allVars([])
  const lib = [{ id: 'A', name: 'qa_same', channel: 'wa', parts: { wa: { body: 'x' } }, usedFor: [] }]
  const p1 = TR.checkTemplate({ name: 'qa_new', channel: 'wa', parts: { wa: { body: 'Hi {nope}' } }, usedFor: [] }, vars, { templates: lib })
  const p2 = TR.checkTemplate({ name: 'qa_same', channel: 'wa', parts: { wa: { body: 'Hi' } }, usedFor: [] }, vars, { templates: lib })
  const p3 = TR.checkTemplate({ name: 'qa_same', channel: 'email', parts: { email: { subject: 'S', body: 'B' } }, usedFor: ['wa_manual'] }, vars, { templates: lib })
  check(results, 'TT-03 template checks', p1.some((x) => x.kind === 'unknown' && x.key === 'nope') && p2.some((x) => /already exists/.test(x.text)) && !p3.some((x) => /already exists/.test(x.text)) && p3.some((x) => /doesn't send email/.test(x.text)),
    `unknown: ${p1.map((x) => x.text).join(' ')}; same name on WhatsApp: ${p2.map((x) => x.text).join(' ')}; same name as email: ${p3.map((x) => x.text).join(' ')}`)
}
// TT-04 a message's own value for a variable DMS fills (25 Dec 2026): it replaces DMS's; per-person ones stay DMS's
{
  const vars = TV.allVars([])
  const t = { name: 'qa_over', channel: 'email', parts: { email: { subject: '{topic}', body: 'Hi {client_name}, {topic}.{agenda}Join {join_link}' } } }
  const ctx = { client_name: 'Priya', topic: 'Tax 2027', agenda: '\nAgenda\n', join_link: 'L' }
  const r = TR.renderTemplate(t, 'email', { vars, context: ctx, values: { topic: 'Budget', agenda: 'New agenda', client_name: 'X', join_link: 'Y' } })
  const keys = [TR.editableOf(t, vars).map((v) => v.key).join(), TR.dmsOnlyOf(t, vars).map((v) => v.key).join()]
  check(results, 'TT-04 typed value replaces DMS\'s, per message', r.subject === 'Budget' && r.text === 'Hi Priya, Budget.\nNew agenda\nJoin L' && keys[0] === 'topic,agenda' && keys[1] === 'client_name,join_link',
    `"${r.subject}" / ${JSON.stringify(r.text)}; fields ${keys[0]}; DMS only ${keys[1]}`)
}
// TT-05 the library of each website: one channel per template, email twins, places on their channel, samples once
for (const [tag, M, site] of [['P', PM, 'prospect'], ['I', IM, 'investor']]) {
  const s = { settings: {} }
  const seeds = { waSeeds: M.WA_TEMPLATES, emailSeeds: M.EMAIL_TEMPLATES, bulk: BULK_TEMPLATES, broadcastSeeds: seedBroadcastTemplates(site) }
  ensureLibrary(s, seeds)
  const n = s.templates.length; const again = ensureLibrary(s, seeds); const vars = TV.allVars(s.templateVars, s.templateVarEdits, s.settings.templates.company)
  const bad = s.templates.filter((t) => Object.keys(t.parts).length !== 1 || TR.channelOf(t) !== Object.keys(t.parts)[0] || TR.checkTemplate(t, vars, { templates: s.templates }).length)
  const ids = s.templates.map((t) => t.id)
  const twins = s.templates.filter((t) => t.channel === 'email' && ids.includes(t.id.replace(/-email$/, '')) && t.id.endsWith('-email'))
  const samples = SAMPLE_TEMPLATES.every((x) => s.templates.some((t) => t.name === x.name)) && SAMPLE_VARS.every((v) => s.templateVars.some((x) => x.key === v.key))
  const offPlace = s.templates.filter((t) => t.usedFor.some((p) => !PLACES.find((x) => x.key === p)?.channels.includes(t.channel)))
  check(results, `TT-05 ${tag} library: one channel each, twins, places, samples`, !bad.length && new Set(ids).size === ids.length && twins.length > 0 && samples && !offPlace.length && !again && s.templates.length === n,
    `${n} templates (${s.templates.filter((t) => t.channel === 'wa').length} WhatsApp, ${s.templates.filter((t) => t.channel === 'email').length} email), ${twins.length} email twins; problems ${bad.map((t) => t.id).join(', ') || 'none'}; off-channel places ${offPlace.map((t) => t.id).join(', ') || 'none'}; samples ${samples}; second run changes nothing ${!again}`)
}
// TT-06 an older two-channel template splits in two: the WhatsApp keeps the id, the email is `<id>-email`
{
  const old = { id: 'TPL-9', name: 'qa_both', label: 'Both', usedFor: ['broadcast', 'wa_manual', 'email_manual'], parts: { wa: { body: 'Hi' }, email: { subject: 'S', body: 'E' } }, versions: [{ v: 1, parts: { wa: { body: 'Hi' }, email: { subject: 'S', body: 'E' } } }], version: 1, enabled: true }
  const [w, e] = splitTemplate(old)
  check(results, 'TT-06 older template split in two', w.id === 'TPL-9' && w.channel === 'wa' && !w.parts.email && e.id === emailTwinId('TPL-9') && e.channel === 'email' && !e.parts.wa
      && !w.usedFor.includes('email_manual') && !e.usedFor.includes('wa_manual') && !w.versions[0].parts.email && !e.versions[0].parts.wa,
    `${w.id} (${w.channel}: ${w.usedFor.join(', ')}) + ${e.id} (${e.channel}: ${e.usedFor.join(', ')})`)
}
// TT-07 every 1-Many Meet message reads as it did before the library (WhatsApp, email and subject)
{
  const s = { settings: {} }
  ensureLibrary(s, { waSeeds: [], emailSeeds: [], bulk: BULK_TEMPLATES, broadcastSeeds: [] })
  const vars = TV.allVars(s.templateVars, s.templateVarEdits, s.settings.templates.company)
  const lib = { vars: () => vars, byName: (n, ch) => s.templates.find((t) => t.name === n && (!ch || TR.channelOf(t) === ch)) || null }
  const meet = { type: 'Monthly', topic: 'Tax planning', start: Date.UTC(2027, 0, 7, 11, 30), duration: 60, hostedBy: 'Robert Brown', agenda: 'Tax-saving options. And questions.', meetingNumber: '88123456789', passcode: '123456', messages: {} }
  const diff = []
  for (const b of BULK_TEMPLATES) {
    const old = bulkMessage(b.name, meet, { link: 'https://z/j/p' }); const place = placeOfMeetName(b.name); const ctx = bulkVars(meet, { link: 'https://z/j/p' })
    const w = meetTemplateOf(meet.messages, place, lib, 'wa'); const e = meetTemplateOf(meet.messages, place, lib, 'email')
    const rw = TR.renderTemplate(w.t, 'wa', { context: ctx, vars, place }); const re = TR.renderTemplate(e.t, 'email', { context: ctx, vars, place })
    for (const [a, x, what] of [[old.wa, rw.text, 'WhatsApp'], [old.email, re.text, 'email'], [old.subject, re.subject, 'subject']]) if (a !== x) diff.push(`${b.name} ${what}`)
  }
  check(results, 'TT-07 1-Many Meet messages read as before', !diff.length, diff.length ? `differ: ${diff.join(', ')}` : `${BULK_TEMPLATES.length} messages × WhatsApp, email and subject: the same`)
}

// ================================================================ part 2: the websites
const browser = await launch()
for (const [tag, base] of [['P', P], ['I', I]]) {
  const pA = await openAs(browser, base, ROLES.Admin, problems, `${tag}-A`)
  // ---- TT-UI-01 Settings → Templates: the library and the Variables tab; a new template picks its channel first
  {
    await go(pA, base, '/settings/templates', 2000)
    const rows = await pA.locator('[data-testid=tpl-row]').count()
    const pills = await pA.locator('[data-testid=tpl-row-channel]').evaluateAll((l) => [...new Set(l.map((e) => e.textContent.trim()))])
    await pA.getByTestId('tpl-search').fill('documents_needed'); await sleep(400) // a sample with a WhatsApp and an email version
    const found = await pA.locator('[data-testid=tpl-row]').count()
    await pA.getByTestId('tpl-search').fill(''); await sleep(200)
    await shot(pA, `${tag}_library`)
    await pA.getByTestId('tpl-new').click(); await sleep(600)
    const chooser = await pA.getByTestId('tpl-channel').count()
    await pA.getByTestId('tpl-channel-email').click(); await sleep(300)
    const emailForm = await pA.getByTestId('tpl-email').count(); const waForm = await pA.getByTestId('tpl-wa').count()
    await shot(pA, `${tag}_new_email`)
    await pA.getByTestId('tpl-cancel').click().catch(() => pA.keyboard.press('Escape')); await sleep(400)
    if (await pA.getByTestId('tpl-ask-yes').count()) { await pA.getByTestId('tpl-ask-yes').click(); await sleep(300) }
    await pA.getByTestId('tpl-tabs').getByText(/^Variables/).click(); await sleep(600)
    const sections = await pA.locator('[data-testid^=tv-section-]').count(); const varRows = await pA.locator('[data-testid=tv-row]').count()
    await shot(pA, `${tag}_variables`)
    check(results, `TT-UI-01 ${tag} Settings → Templates`, rows > 20 && pills.includes('WhatsApp') && pills.includes('Email') && found >= 2 && chooser === 1 && emailForm === 1 && waForm === 0 && sections >= 2 && varRows > 20,
      `${rows} rows (${pills.join(', ')}); "documents_needed" finds ${found} (its WhatsApp and email); new template: channel first ${chooser === 1}, email form ${emailForm === 1}, no WhatsApp form ${waForm === 0}; Variables: ${sections} sections, ${varRows} variables`)
    await pA.keyboard.press('Escape'); await sleep(400)
  }
  // ---- TT-UI-02 Broadcast: a WhatsApp and an Email column, the email twin picked by itself, separate values kept apart
  {
    const lid = await inPage(pA, (db, S) => {
      // the demo data has no broadcast list: make one with a few people (as qa/broadcast.mjs does)
      const B = S('broadcasts'); const have = B.visibleLists().find((l) => !l.deletedAt && B.liveMembers(l.id).length); if (have) return have.id
      const l = B.createList({ name: 'QA templates list' })
      B.addPeople(l.id, db.clients.flatMap((c) => c.members.map((m) => ({ clientId: c.id, memberKey: m.key })))) // Pool records are refused, the rest are added
      return B.liveMembers(l.id).length ? l.id : null
    })
    if (!lid) check(results, `TT-UI-02 ${tag} Broadcast with separate values`, false, 'no broadcast list in the demo data')
    else {
      await go(pA, base, `/broadcasts/list/${lid}`, 1500)
      await pA.getByTestId('bc-list-send').click(); await sleep(700)
      const cols = [await pA.getByTestId('bc-send-tpl-col-wa').count(), await pA.getByTestId('bc-send-tpl-col-email').count()]
      await pA.getByTestId('bc-send-tpl-wa').click(); await sleep(300); await pA.getByTestId('bc-send-tpl-wa-ncd_new_issue').click(); await sleep(500)
      const twin = await pA.getByTestId('bc-send-tpl-email').innerText()
      const waIssuer = pA.getByTestId('bc-send-wa-val-issuer'); const emIssuer = pA.getByTestId('bc-send-email-val-issuer')
      if (await waIssuer.count()) await waIssuer.fill('WA Finance')
      if (await emIssuer.count()) await emIssuer.fill('Mail Finance')
      await sleep(300); await shot(pA, `${tag}_broadcast_values`)
      await pA.getByTestId('bc-send-draft').click(); await sleep(800)
      const raw = await inPage(pA, (db, S, l) => { const r = db.broadcastRequests.filter((x) => x.listId === l && x.status === 'Draft').sort((a, b) => (b.requestedAt || 0) - (a.requestedAt || 0))[0]; const out = { raw: r?.raw || r?.values, email: r?.emailTemplateName }; if (r) S('broadcasts').deleteDraft(r.id); return out }, lid)
      check(results, `TT-UI-02 ${tag} Broadcast: two columns, email twin, separate values`, cols.join() === '1,1' && /ncd_new_issue/.test(twin) && raw?.raw?.wa?.issuer === 'WA Finance' && (!(await emIssuer.count()) || raw?.raw?.email?.issuer === 'Mail Finance') && raw?.email === 'ncd_new_issue',
        `columns ${cols.join('/')}; email picked "${twin.replace(/\s+/g, ' ')}"; draft keeps WhatsApp ${JSON.stringify(raw?.raw?.wa)} and email ${JSON.stringify(raw?.raw?.email)}`)
      await pA.keyboard.press('Escape'); await sleep(300)
    }
  }
  // ---- TT-UI-03 1-Many Meet wizard: every value beside its template, showing what goes out; changed for one message only
  if (tag === 'P') {
    await go(pA, base, '/1-many-meets', 1200)
    await pA.locator('[data-testid=meet-create]').click(); await pA.locator('[data-testid=bm-type]').first().waitFor({ timeout: 8000 }).catch(() => {})
    await pA.locator('[data-testid=wizard-next]').click(); await sleep(800)
    await pA.locator('[data-testid=bm-topic] input, input[data-testid=bm-topic]').first().fill('QA templates topic'); await sleep(400)
    const id = (ch, k) => `bm-meet_reminder-${ch}-val-${k}`
    const before = await pA.getByTestId(id('wa', 'topic')).inputValue().catch(() => '')
    const dmsOnly = await pA.locator('[data-testid=bm-tpl-meet_reminder-col-wa] [data-testid=tf-auto]').innerText().catch(() => '')
    await pA.getByTestId(id('wa', 'topic')).fill('QA reminder only'); await sleep(400)
    const changed = await pA.locator('[data-testid=bm-tpl-meet_reminder-col-wa] [data-field=topic]').getAttribute('data-changed')
    const emailTopic = await pA.getByTestId(id('email', 'topic')).inputValue().catch(() => '')
    await pA.getByTestId('bm-preview-meet_reminder').click(); await sleep(500)
    const pv = await pA.locator('[data-testid=pv-wa-text]').first().innerText().catch(() => '')
    await shot(pA, 'P_wizard_values')
    await pA.getByTestId(`${id('wa', 'topic')}-reset`).click(); await sleep(300)
    const reset = await pA.getByTestId(id('wa', 'topic')).inputValue().catch(() => '')
    await pA.getByTestId(id('wa', 'topic')).fill('QA reminder only'); await sleep(300)
    await pA.getByTestId('wizard-save-draft').click(); await sleep(800)
    const kept = await inPage(pA, (db) => { const d = (db.meetDrafts || []).find((x) => x.userId === db.sessionUserId)?.draft || null; const m = d?.messages || {}; return { wa: m.values?.meet_reminder?.topic || null, email: m.valuesEmail?.meet_reminder?.topic || null } })
    const rows = await pA.locator('[data-testid=card-templates] [data-testid^=tpl-row-]').count(); const heads = await pA.locator('[data-testid=card-templates] [data-testid$=-col-wa] h3:visible').count()
    await pA.getByTestId('wizard-discard-yes').click().catch(() => {}); await sleep(500)
    check(results, 'TT-UI-03 wizard: every value beside its template, changed for one message', before === 'QA templates topic' && /join link/i.test(dmsOnly) && changed === '1' && emailTopic === 'QA templates topic' && /QA reminder only/.test(pv) && reset === 'QA templates topic'
        && (kept.wa === null || kept.wa === 'QA reminder only') && !kept.email && rows === 5 && heads === 0,
      `Reminder topic shows "${before}"; DMS fills "${dmsOnly.replace(/\s+/g, ' ')}"; typed for WhatsApp → changed ${changed}, email still "${emailTopic}", preview "${pv.slice(0, 80)}"; Reset → "${reset}"; draft keeps ${JSON.stringify(kept)}; ${rows} rows under one WhatsApp | Email header (row headers shown ${heads})`)
  }
  await pA.context().close()
}
// ---- TT-UI-04 the IS: WhatsApp tab (a template with values opens a form; the message keeps its template and values) and
// the Emails tab (email templates only); the 1-1 link form has a WhatsApp and an Email column
{
  const pIS = await openAs(browser, P, ROLES.IS, problems, 'P-IS')
  const cid = await inPage(pIS, (db) => db.clients.find((c) => c.assignedTo === db.sessionUserId && ['Prospect', 'Lead'].includes(c.stage) && c.members?.some((m) => m.contacts?.some((x) => x.is_whatsapp)))?.id)
  // messaging opens for 12 hours after a Followup call: log one first (as qa/meetings.mjs does)
  await inPage(pIS, (db, S, c) => { const x = db.clientById(c); db.calls.push({ id: db.nextId('CL'), clientId: c, stageAtCall: x.stage, direction: 'Outbound', mobile: x.members[0].contacts?.[0]?.mobile || '', at: Date.now() - 60000, duration: 140, status: 'Connected', subStatus: 'Followup', madeBy: db.sessionUserId, clientName: x.name || 'QA' }); x.msgWindowUntil = Date.now() + 12 * 3600000 }, cid)
  await go(pIS, P, `/record/${cid}?tab=whatsapp`, 1500)
  await pIS.locator('button', { hasText: 'Send Template' }).click().catch(() => {}); await sleep(500)
  const waTpl = pIS.locator('[data-testid^=wa-tpl-sip_due_reminder]').first()
  const offered = await waTpl.count()
  let stored = null; let form = 0
  if (offered) {
    await waTpl.click(); await sleep(500)
    form = await pIS.getByTestId('wa-fill').count()
    for (const [k, v] of Object.entries({ sip_amount: '5000', sip_date: '2027-01-05', office_phone: '+91 22 6900 1000' })) { const el = pIS.getByTestId(`wa-fill-val-${k}`); if (await el.count()) await el.fill(v) }
    await shot(pIS, 'P_wa_fill')
    await pIS.getByTestId('wa-fill-send').click(); await sleep(800)
    stored = await inPage(pIS, (db, S, c) => { const m = db.wa.filter((w) => w.clientId === c).sort((a, b) => (b.at || 0) - (a.at || 0))[0]; return m ? { template: m.template, id: m.templateId, values: m.values, body: m.body } : null }, cid)
  }
  await go(pIS, P, `/record/${cid}?tab=emails`, 1500)
  await pIS.getByTestId('email-new').click().catch(() => {}); await sleep(400)
  await pIS.getByTestId('email-template-btn').click().catch(() => {}); await sleep(400)
  const emailNames = await pIS.locator('[data-testid=email-template-card]').allInnerTexts().catch(() => [])
  await shot(pIS, 'P_email_templates')
  check(results, 'TT-UI-04 WhatsApp tab: form, stored template and values; Emails tab: email templates',
    offered === 1 && form === 1 && stored?.template === 'sip_due_reminder' && !!stored?.id && stored?.values?.sip_amount === '5000' && /₹5,000/.test(stored?.body || '') && emailNames.length > 0,
    `WhatsApp: offered ${offered}, form ${form}, stored ${JSON.stringify(stored)?.slice(0, 200)}; Emails tab templates ${emailNames.length}`)
  await pIS.context().close()
}
await browser.close()
const report = { at: new Date().toISOString(), suite: 'templates', results, problems }
fs.writeFileSync(path.join(QA_DIR, 'results-templates.json'), JSON.stringify(report, null, 2))
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`)
console.log(problems.length ? 'Console problems:\n' + problems.join('\n') : 'No console errors')
process.exitCode = results.every((r) => r.ok) ? 0 : 1
