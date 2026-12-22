/**
 * Ticketmaster Discovery API (v2): concerts, sports, theater and family shows
 * at larger venues across the area. Needs a free API key from
 * https://developer.ticketmaster.com — set VITE_TICKETMASTER_KEY in a .env file.
 * Default quota: 5,000 calls a day, 5 a second.
 */
import type { EventStatus, AgeSuitability, Category, SceneEvent } from '../../types/event'
import { AREA, fetchJson, REGION_HUBS, searchEach, type SearchArea } from './area'

export const TICKETMASTER_KEY: string | undefined = import.meta.env.VITE_TICKETMASTER_KEY

interface TmImage { url: string; width: number; ratio?: string }
export interface TmEvent {
  id: string
  name: string
  url?: string
  info?: string
  description?: string
  pleaseNote?: string
  ticketLimit?: { info?: string }
  doorsTimes?: { localTime?: string }
  sales?: { public?: { startDateTime?: string } }
  accessibility?: { info?: string }
  dates?: { start?: { localDate?: string; localTime?: string; dateTime?: string }; status?: { code?: string } }
  classifications?: { segment?: { name?: string }; genre?: { name?: string }; subGenre?: { name?: string } }[]
  priceRanges?: { min?: number; max?: number; currency?: string }[]
  images?: TmImage[]
  ageRestrictions?: { legalAgeEnforced?: boolean }
  _embedded?: { attractions?: { name?: string }[]; venues?: { name?: string; address?: { line1?: string }; city?: { name?: string }; state?: { stateCode?: string }; location?: { latitude?: string; longitude?: string } }[] }
}

function categoryFor(e: TmEvent): Category {
  const seg = e.classifications?.[0]?.segment?.name?.toLowerCase() ?? ''
  const genre = e.classifications?.[0]?.genre?.name?.toLowerCase() ?? ''
  if (seg === 'music') return 'music'
  if (seg === 'sports') return 'sports'
  if (seg === 'arts & theatre') return 'shows'
  if (seg === 'family' || genre.includes('family') || genre.includes('children')) return 'family'
  return 'shows'
}

function pickTmImage(all: TmImage[] = []): string | undefined {
  // Ticketmaster's generic category art lives under /dam/c/; event photos under /dam/a/.
  const images = all.filter((i) => !/\/dam\/c\//.test(i.url))
  const wide = images.filter((i) => i.ratio === '16_9' && i.width >= 640).sort((a, b) => a.width - b.width)
  return (wide[0] ?? images[0])?.url
}

/** Ticketmaster's status codes: onsale, offsale, cancelled/canceled, postponed, rescheduled. */
export function tmStatus(code = ''): EventStatus {
  const c = code.toLowerCase()
  if (c.startsWith('cancel')) return 'cancelled'
  if (c === 'postponed') return 'postponed'
  if (c === 'rescheduled') return 'rescheduled'
  return 'scheduled'
}

const clean = (t?: string) => (t ?? '').replace(/\s+/g, ' ').trim()

function niceTime(t?: string): string | null {
  if (!t) return null
  const [h, m] = t.split(':').map(Number)
  if (!Number.isFinite(h)) return null
  return new Date(2000, 0, 1, h, m || 0).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/** One line for the card: the promoter's text if any, else genre + lineup. */
function tmSummary(e: TmEvent, venue?: string): string {
  const text = clean(e.description) || clean(e.info)
  if (text) return text.length > 220 ? `${text.slice(0, 217).trimEnd()}…` : text
  const c = e.classifications?.[0]
  const kind = [c?.genre?.name, c?.subGenre?.name].filter((n) => n && n !== 'Undefined' && n !== 'Other')[0] ?? c?.segment?.name ?? 'Live event'
  return `${kind} at ${venue ?? 'a local venue'}.`
}

/**
 * Everything Ticketmaster tells us, for the event page. Many listings leave
 * "info" empty, so the lineup, genre, doors time and on-sale date fill in.
 */
function tmDetails(e: TmEvent, venue?: string): string[] {
  const out: string[] = []
  const desc = clean(e.description)
  const info = clean(e.info)
  if (desc) out.push(desc)
  if (info && info !== desc) out.push(info)
  const acts = (e._embedded?.attractions ?? []).map((a) => clean(a.name)).filter(Boolean)
  if (acts.length > 1) out.push(`Lineup: ${acts.join(', ')}.`)
  else if (acts.length === 1 && acts[0].toLowerCase() !== e.name.toLowerCase()) out.push(`Featuring ${acts[0]}.`)
  const c = e.classifications?.[0]
  const genre = [c?.segment?.name, c?.genre?.name, c?.subGenre?.name].filter((n) => n && n !== 'Undefined' && n !== 'Other')
  if (genre.length && !desc && !info) out.push(`${[...new Set(genre)].join(' · ')} at ${venue ?? 'a local venue'}.`)
  const doors = niceTime(e.doorsTimes?.localTime)
  if (doors) out.push(`Doors open at ${doors}.`)
  if (e.ageRestrictions?.legalAgeEnforced) out.push('Age limits apply. Check the ticket page before you buy.')
  const onsale = e.sales?.public?.startDateTime ? new Date(e.sales.public.startDateTime) : null
  if (onsale && onsale.getTime() > Date.now()) out.push(`Tickets go on sale ${onsale.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}.`)
  if (clean(e.pleaseNote)) out.push(`Please note: ${clean(e.pleaseNote)}`)
  if (clean(e.ticketLimit?.info)) out.push(clean(e.ticketLimit?.info))
  if (clean(e.accessibility?.info)) out.push(`Accessibility: ${clean(e.accessibility?.info)}`)
  return out
}

export function tmToScene(e: TmEvent): SceneEvent | null {
  const venue = e._embedded?.venues?.[0]
  const start = e.dates?.start
  if (!start?.localDate) return null
  const startIso = start.dateTime ?? new Date(`${start.localDate}T${start.localTime ?? '19:00:00'}`).toISOString()
  const price = e.priceRanges?.[0]
  const age: AgeSuitability = e.ageRestrictions?.legalAgeEnforced ? '21+' : categoryFor(e) === 'family' ? 'family' : 'all-ages'
  return {
    id: `tm-${e.id}`,
    title: e.name,
    category: categoryFor(e),
    tags: [
      ...(categoryFor(e) === 'family' ? ['family'] : categoryFor(e) === 'music' ? ['lively', 'live music'] : ['lively']),
      // Ticketmaster files stand-up and improv under the Comedy genre.
      ...(e.classifications ?? []).some((c) => /comedy/i.test(`${c.genre?.name ?? ''} ${c.subGenre?.name ?? ''}`)) ? ['funny', 'date night'] : [],
    ],
    venue: venue?.name ?? 'Venue TBA',
    town: venue?.city?.name ? `${venue.city.name}, ${venue.state?.stateCode ?? ''}`.trim() : AREA.name,
    location: {
      lat: Number(venue?.location?.latitude ?? AREA.center.lat),
      lng: Number(venue?.location?.longitude ?? AREA.center.lng),
    },
    start: startIso,
    price: price?.min != null
      ? {
          min: { amountCents: Math.round(price.min * 100), currency: price.currency ?? 'USD' },
          max: price.max != null ? { amountCents: Math.round(price.max * 100), currency: price.currency ?? 'USD' } : null,
          status: 'confirmed',
        }
      : { min: null, max: null, status: 'missing' },
    age,
    local: false,
    description: tmSummary(e, venue?.name),
    details: tmDetails(e, venue?.name),
    address: venue?.address?.line1 ? [venue.address.line1, venue.city?.name, venue.state?.stateCode].filter(Boolean).join(', ') : undefined,
    source: 'live',
    url: e.url,
    image: pickTmImage(e.images),
    status: tmStatus(e.dates?.status?.code),
  }
}

/**
 * On the live site the search goes through our own server (/api/ticketmaster),
 * which holds the key and caches results. VITE_TICKETMASTER_KEY is only for
 * running the app on your own computer.
 */
async function searchTicketmaster(now: Date, area: SearchArea, size: number): Promise<SceneEvent[]> {
  let url: string
  if (TICKETMASTER_KEY) {
    const params = new URLSearchParams({
      apikey: TICKETMASTER_KEY,
      latlong: `${area.center.lat},${area.center.lng}`,
      radius: String(area.radiusMiles),
      unit: 'miles',
      size: String(size),
      sort: 'date,asc',
      startDateTime: now.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    })
    url = `https://app.ticketmaster.com/discovery/v2/events.json?${params}`
  } else {
    const params = new URLSearchParams({ lat: String(area.center.lat), lng: String(area.center.lng), radius: String(area.radiusMiles), size: String(size) })
    url = `${import.meta.env.BASE_URL}api/ticketmaster?${params}`
  }
  const body = await fetchJson<{ _embedded?: { events?: TmEvent[] }; error?: string }>(url).catch((err: unknown) => {
    // No server here (a preview or plain file host): treat it like a missing key.
    if (!TICKETMASTER_KEY && err instanceof Error && /HTTP (404|503)/.test(err.message)) throw new Error('needs-key')
    throw err
  })
  return (body._embedded?.events ?? []).map(tmToScene).filter((e): e is SceneEvent => e !== null)
}

/**
 * Events around one chosen city, or (no city) around each regional hub so
 * many cities are represented.
 */
export async function fetchTicketmaster(now: Date, area?: SearchArea): Promise<SceneEvent[]> {
  if (area) return searchTicketmaster(now, area, 100)
  return searchEach(REGION_HUBS, (hub) => searchTicketmaster(now, hub, hub.size ?? 40))
}

/** One event by id, for shared links to shows outside the current area. */
export async function fetchTicketmasterEvent(id: string): Promise<SceneEvent | null> {
  const tmId = id.replace(/^tm-/, '')
  const url = TICKETMASTER_KEY
    ? `https://app.ticketmaster.com/discovery/v2/events/${encodeURIComponent(tmId)}.json?apikey=${TICKETMASTER_KEY}`
    : `${import.meta.env.BASE_URL}api/ticketmaster?id=${encodeURIComponent(tmId)}`
  try {
    const e = tmToScene(await fetchJson<TmEvent>(url))
    return e && e.status !== 'cancelled' ? e : null
  } catch {
    return null
  }
}
