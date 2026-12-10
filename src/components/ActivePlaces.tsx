import { ExternalLink, MapPin } from 'lucide-react'
import { placeMapHref, searchNearHref, type ActivePlace, type PlaceSearch } from '../data/activePlaces'
import { distanceMiles, formatMiles } from '../lib/discovery'
import type { GeoPoint } from '../types/event'

interface Props {
  heading: string
  places: ActivePlace[]
  searches: PlaceSearch[]
  /** Optional line under the heading. */
  note?: string
  /** Where distances are measured from. */
  from: GeoPoint
  /** Hide places farther than this (null = any). */
  maxMiles: number | null
}

/** Mood extras: places worth going (Get active, Holiday lights), plus map searches nearby. */
export function ActivePlaces({ heading, places: all, searches, note, from, maxMiles }: Props) {
  const places = all
    .map((p) => ({ p, miles: distanceMiles(from, p.location) }))
    .filter(({ miles }) => maxMiles === null || miles <= maxMiles)
    .sort((a, b) => a.miles - b.miles)

  return (
    <section className="getactive" aria-label={heading}>
      <h3 className="getactive__heading">{heading}</h3>
      {note && <p className="getactive__note">{note}</p>}
      <div className="getactive__search">
        {searches.map((s) => (
          <a key={s.label} className="chip" href={searchNearHref(s.query, from)} target="_blank" rel="noopener noreferrer">
            <MapPin size={14} strokeWidth={2.5} aria-hidden="true" /> {s.label} near you
          </a>
        ))}
      </div>
      {places.length > 0 && (
        <ul className="getactive__list">
          {places.map(({ p, miles }) => (
            <li key={p.name} className="getactive__item">
              <a href={placeMapHref(p)} target="_blank" rel="noopener noreferrer">
                <span className="getactive__kind">{p.kind} · {formatMiles(miles)}</span>
                <span className="getactive__name">{p.name}</span>
                <span className="getactive__blurb">{p.blurb}</span>
                <span className="getactive__town">{p.town} <ExternalLink size={13} strokeWidth={2.25} aria-hidden="true" /></span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
