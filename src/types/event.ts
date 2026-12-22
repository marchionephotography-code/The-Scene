/** Where a piece of data came from. Never show "sample" data as live or verified. */
export type DataSource = 'sample' | 'live'

export type Category =
  | 'music'
  | 'sports'
  | 'shows'
  | 'arts'
  | 'food'
  | 'outdoors'
  | 'family'

/** Price status labels from the SCENE budget rules. */
export type PriceStatus = 'confirmed' | 'estimate' | 'missing' | 'manual' | 'sample'

export interface Money {
  /** Whole cents, never decimals. */
  amountCents: number
  currency: string
}

export interface EventPrice {
  /** null = free. */
  min: Money | null
  max: Money | null
  status: PriceStatus
}

export type AgeSuitability = 'all-ages' | 'family' | '18+' | '21+'

export interface GeoPoint {
  lat: number
  lng: number
}

export interface SceneEvent {
  id: string
  title: string
  category: Category
  /** Short mood tags used for recommendations, e.g. "chill", "lively". */
  tags: string[]
  venue: string
  town: string
  location: GeoPoint
  /** ISO 8601 with offset. */
  start: string
  end?: string
  price: EventPrice
  age: AgeSuitability
  /** True for small, local, or lesser-known events. */
  local: boolean
  description: string
  /** The fuller write-up for the event page, as paragraphs, when the source has one. */
  details?: string[]
  /** Every start time that day when the same event runs more than once (ISO, earliest first). */
  showtimes?: string[]
  /** Street address, when the source gives one (used for directions). */
  address?: string
  source: DataSource
  /** Who runs it, when known, e.g. a public library. */
  host?: { name: string; kind: 'library' | 'museum' | 'venue' }
  /** Link to the organizer's own page for this event (live sources only). */
  url?: string
  /** The organizer's own photo for this event, when the source provides one. */
  image?: string
  /** Set when the source says plans changed. Cancelled events never reach the screen. */
  status?: EventStatus
}

export type EventStatus = 'scheduled' | 'postponed' | 'rescheduled' | 'cancelled'
