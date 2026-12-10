import { ExternalLink, MapPin } from 'lucide-react'
import { ACTIVE_PLACES, ACTIVE_SEARCHES, placeMapHref, searchNearHref } from '../data/activePlaces'
import { distanceMiles, formatMiles } from '../lib/discovery'
import type { GeoPoint } from '../types/event'

interface Props {
  /** Where distances are measured from. */
  from: GeoPoint
  /** Hide places farther than this (null = any). */
  maxMiles: number | null
}

/** "Get active" extras: always-open places, plus searches for courts and trails nearby. */
export function ActivePlaces({ from, maxMiles }: Props) {
  const places = ACTIVE_PLACES
    .map((p) => ({ p, miles: distanceMiles(from, p.location) }))
    .filter(({ miles }) => maxMiles === null || miles <= maxMiles)
    .sort((a, b) => a.miles - b.miles)

  return (
    <section className="getactive" aria-labelledby="active-heading">
      <h3 id="active-heading" className="getactive__heading">Places to get active, any day</h3>
      <div className="getactive__search">
        {ACTIVE_SEARCHES.map((s) => (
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
