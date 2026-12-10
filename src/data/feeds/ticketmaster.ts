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
  pleaseNote?: string
  accessibility?: { info?: string }
  dates?: { start?: { localDate?: string; localTime?: string; dateTime?: string }; status?: { code?: string } }
  classifications?: { segment?: { name?: string }; genre?: { name?: string } }[]
  priceRanges?: { min?: number; max?: number; currency?: string }[]
  images?: TmImage[]
  ageRestrictions?: { legalAgeEnforced?: boolean }
  _embedded?: { venues?: { name?: string; address?: { line1?: string }; city?: { name?: string }; state?: { stateCode?: string }; location?: { latitude?: string; longitude?: string } }[] }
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

function pickTmImage(images: TmImage[] = []): string | undefined {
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
    tags: categoryFor(e) === 'family' ? ['family'] : categoryFor(e) === 'music' ? ['lively', 'live music'] : ['lively'],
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
    description: e.info ?? `${e.classifications?.[0]?.genre?.name ?? 'Live event'} at ${venue?.name ?? 'a local venue'}.`,
    details: [
      e.info,
      e.pleaseNote && `Please note: ${e.pleaseNote}`,
      e.accessibility?.info && `Accessibility: ${e.accessibility.info}`,
    ].filter((t): t is string => Boolean(t && t.trim())).map((t) => t.replace(/\s+/g, ' ').trim()),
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
  return searchEach(REGION_HUBS, (hub) => searchTicketmaster(now, hub, 40))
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
