// Social and website links (PROMPT_SEARCH_TAGS_DATA.md §3): accept what people paste, store one clean URL, show a
// short handle. Shared by both websites; the Data tab keeps each link in the person's Data fields as social_<key>
// (23 Dec 2026, clash: Data fields live in member.extra). Links are for information only, never for messaging.

// DECISION-ST-02 (default, confirm): LinkedIn added, listed first.
export const SOCIAL = [
  { key: 'linkedin', label: 'LinkedIn', field: 'social_linkedin', placeholder: 'linkedin.com/in/name' },
  { key: 'x', label: 'X', field: 'social_x', placeholder: '@username' },
  { key: 'youtube', label: 'YouTube', field: 'social_youtube', placeholder: 'youtube.com/@channel' },
  { key: 'facebook', label: 'Facebook', field: 'social_facebook', placeholder: 'username or facebook.com/name' },
  { key: 'instagram', label: 'Instagram', field: 'social_instagram', placeholder: '@username' },
  { key: 'website', label: 'Website', field: 'social_website', placeholder: 'Website URL' },
]
export const SOCIAL_FIELDS = SOCIAL.map((s) => s.field)
export const socialByField = (f) => SOCIAL.find((s) => s.field === f)

const DOMAINS = {
  linkedin: ['linkedin.com', 'lnkd.in'],
  x: ['x.com', 'twitter.com'],
  youtube: ['youtube.com', 'youtu.be'],
  facebook: ['facebook.com', 'fb.com', 'fb.me'],
  instagram: ['instagram.com', 'instagr.am'],
}
const NAME = { linkedin: 'LinkedIn profile', x: 'X profile', youtube: 'YouTube channel', facebook: 'Facebook profile', instagram: 'Instagram profile', website: 'website' }
const TRACKING = /^(utm_.*|igsh|igshid|fbclid|gclid|si|feature|ref|ref_src|ref_url|s|t|mibextid|trk|originalSubdomain)$/i

/** The platform a host belongs to ('' for any other site). */
function platformOf(host) {
  const h = host.replace(/^(www\.|m\.|mobile\.|in\.)/, '')
  return Object.keys(DOMAINS).find((k) => DOMAINS[k].some((d) => h === d || h.endsWith('.' + d))) || ''
}
/** A pasted link as a URL object, or null when it isn't a web address. */
function asUrl(raw) {
  const s = raw.trim()
  if (!/[a-z0-9-]\.[a-z]{2,}/i.test(s.replace(/^https?:\/\//i, '').split(/[/?#]/)[0])) return null
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s.replace(/^\/+/, '')}`)
    for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k)
    u.hash = ''
    return u.hostname.includes('.') ? u : null
  } catch { return null }
}
const pathParts = (u) => u.pathname.split('/').filter(Boolean).map(decodeURIComponent)
const wrong = (key) => ({ error: `This doesn't look like ${['x', 'instagram'].includes(key) ? 'an' : 'a'} ${NAME[key]}.` })
const ok = (url, handle) => ({ url, handle })

/**
 * Clean one link. Returns { url, handle } (url '' when empty) or { error }.
 * The same input gives the same output, and cleaning a stored URL again gives it back unchanged.
 */
export function cleanSocial(key, raw) {
  const s = String(raw ?? '').trim().replace(/\s+/g, '')
  if (!s) return ok('', '')
  // a link when it has http(s)://, a / or a social site's name; otherwise a bare username (riya.shah is a username).
  // The Website field is always a link.
  const host = s.toLowerCase().replace(/^https?:\/\//, '').split(/[/?#]/)[0]
  const u = key === 'website' || /^https?:\/\//i.test(s) || s.includes('/') || platformOf(host) ? asUrl(s) : null
  const on = u ? platformOf(u.hostname.toLowerCase()) : ''
  if (u && key !== 'website' && on !== key) return wrong(key)
  const bare = !u ? s.replace(/^@/, '') : ''
  switch (key) {
    case 'linkedin': {
      if (!u) return { error: 'Paste the LinkedIn profile link, like linkedin.com/in/name.' }
      const [kind, name] = pathParts(u)
      if (!['in', 'company', 'pub'].includes(kind) || !name) return { error: 'Paste the LinkedIn profile link, like linkedin.com/in/name.' }
      return ok(`https://www.linkedin.com/${kind}/${encodeURIComponent(name)}`, `${kind}/${name}`)
    }
    case 'x': {
      const name = u ? pathParts(u)[0] : bare
      if (!name || !/^[A-Za-z0-9_]{1,15}$/.test(name) || ['home', 'i', 'search', 'intent', 'share'].includes(name.toLowerCase())) return { error: 'Type the X username, like @name, or paste the profile link.' }
      return ok(`https://x.com/${name}`, `@${name}`)
    }
    case 'youtube': {
      if (!u) {
        if (!/^[A-Za-z0-9._-]{3,100}$/.test(bare)) return { error: 'Type the channel, like @channel, or paste the channel link.' }
        return ok(`https://www.youtube.com/@${bare}`, `@${bare}`)
      }
      const [a, b] = pathParts(u)
      if (a?.startsWith('@') && a.length > 1) return ok(`https://www.youtube.com/${a}`, a)
      if (['c', 'channel', 'user'].includes(a) && b) return ok(`https://www.youtube.com/${a}/${b}`, a === 'channel' ? 'YouTube channel' : b)
      return { error: 'Paste the channel link, like youtube.com/@channel.' }
    }
    case 'facebook': {
      if (u) {
        const [a] = pathParts(u)
        if (a === 'profile.php') { const id = u.searchParams.get('id'); if (!/^\d+$/.test(id || '')) return { error: 'Paste the whole profile link, with its id.' }; return ok(`https://www.facebook.com/profile.php?id=${id}`, `profile ${id}`) }
        if (!a || ['share', 'sharer', 'groups', 'events', 'watch', 'photo.php', 'story.php', 'login'].includes(a)) return { error: 'Paste the profile link, like facebook.com/name.' }
        if (!/^[A-Za-z0-9.]{3,80}$/.test(a)) return { error: 'Paste the profile link, like facebook.com/name.' }
        return ok(`https://www.facebook.com/${a}`, a)
      }
      if (!/^[A-Za-z0-9.]{3,80}$/.test(bare)) return { error: 'Type the Facebook username, or paste the profile link.' }
      return ok(`https://www.facebook.com/${bare}`, bare)
    }
    case 'instagram': {
      const name = u ? pathParts(u)[0] : bare
      if (!name || !/^[A-Za-z0-9._]{1,30}$/.test(name) || ['p', 'reel', 'reels', 'explore', 'stories', 'accounts'].includes(name.toLowerCase())) return { error: 'Type the Instagram username, like @name, or paste the profile link.' }
      return ok(`https://instagram.com/${name}`, `@${name}`)
    }
    case 'website': {
      if (!u) return { error: 'Type a web address, like moneyhoney.co.in.' }
      const url = u.toString().replace(/\/$/, '')
      return ok(url, u.hostname.replace(/^www\./, ''))
    }
    default: return { error: 'Unknown link.' }
  }
}

/** A stored link's short form for the screen ('' if none or not valid). */
export const socialHandle = (key, url) => (url ? cleanSocial(key, url).handle || '' : '')

/** The links a person has, in order: [{ key, label, url, handle }]. */
export function socialLinksOf(member) {
  const x = member?.extra || {}
  return SOCIAL.filter((s) => x[s.field]).map((s) => ({ key: s.key, label: s.label, url: x[s.field], handle: socialHandle(s.key, x[s.field]) || x[s.field] }))
}
