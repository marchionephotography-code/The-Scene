import { MapPin } from 'lucide-react'
import {
  AGE_LABELS,
  CATEGORIES,
  DISTANCE_OPTIONS,
  PRICE_LABELS,
  type AgeFilter,
  type Filters,
  type PriceFilter,
} from '../lib/discovery'
import type { LibraryStatus, SourceStatus } from '../data/eventSource'
import type { Category } from '../types/event'

interface Props {
  filters: Filters
  hasLocation: boolean
  onChange: (patch: Partial<Filters>) => void
  /** Opens the location picker (shown when no location is set). */
  onSetLocation?: () => void
  /** Which library calendars answered, for the "Hosted by" note. */
  libraries?: LibraryStatus[]
  /** Every live source and whether it is connected. */
  sources?: SourceStatus[]
}

function statusText(s: SourceStatus): string {
  if (s.status === 'ok') return `${s.count} upcoming ${s.count === 1 ? 'event' : 'events'}`
  if (s.status === 'needs-key') return 'not connected yet (needs a free API key)'
  return 'not reachable right now'
}

export function FilterPanel({ filters, hasLocation, onChange, onSetLocation, libraries = [], sources = [] }: Props) {
  const toggleCategory = (c: Category) =>
    onChange({
      categories: filters.categories.includes(c)
        ? filters.categories.filter((x) => x !== c)
        : [...filters.categories, c],
    })

  return (
    <div className="filters">
      <fieldset className="filters__group">
        <legend>Category</legend>
        <div className="chips">
          {CATEGORIES.map((c) => {
            const on = filters.categories.includes(c.id)
            return (
              <button key={c.id} type="button" className={`chip${on ? ' chip--on' : ''}`} aria-pressed={on} onClick={() => toggleCategory(c.id)}>
                {c.label}
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="filters__group">
        <legend>How far will you travel?</legend>
        <div className="chips">
          {DISTANCE_OPTIONS.map((mi) => {
            const on = filters.maxMiles === mi
            return (
              <button key={mi} type="button" className={`chip${on ? ' chip--on' : ''}`} aria-pressed={on} onClick={() => onChange({ maxMiles: mi })}>
                {mi === 250 ? 'Road trip (250 mi)' : `${mi} mi`}
              </button>
            )
          })}
          <button type="button" className={`chip${filters.maxMiles === null ? ' chip--on' : ''}`} aria-pressed={filters.maxMiles === null} onClick={() => onChange({ maxMiles: null })}>
            Any distance
          </button>
        </div>
        {!hasLocation && (
          <div className="filters__empty">
            <p className="hint">Measured from Anderson, SC. Add your location to measure from where you are.</p>
            {onSetLocation && (
              <button type="button" className="nudge" onClick={onSetLocation}>
                <MapPin size={16} strokeWidth={2.25} aria-hidden="true" /> Add your location
              </button>
            )}
          </div>
        )}
      </fieldset>

      <fieldset className="filters__group">
        <legend>Price</legend>
        <div className="chips">
          {(Object.keys(PRICE_LABELS) as PriceFilter[]).map((p) => {
            const on = filters.price === p
            return (
              <button key={p} type="button" className={`chip${on ? ' chip--on' : ''}`} aria-pressed={on} onClick={() => onChange({ price: p })}>
                {PRICE_LABELS[p]}
              </button>
            )
          })}
        </div>
        <p className="hint">Based on the lowest listed ticket price.</p>
      </fieldset>

      <fieldset className="filters__group">
        <legend>Ages</legend>
        <div className="chips">
          {(Object.keys(AGE_LABELS) as AgeFilter[]).map((a) => {
            const on = filters.age === a
            return (
              <button key={a} type="button" className={`chip${on ? ' chip--on' : ''}`} aria-pressed={on} onClick={() => onChange({ age: a })}>
                {AGE_LABELS[a]}
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="filters__group">
        <legend>Hosted by</legend>
        <div className="chips">
          <button
            type="button"
            className={`chip${filters.libraryOnly ? ' chip--on' : ''}`}
            aria-pressed={filters.libraryOnly}
            onClick={() => onChange({ libraryOnly: !filters.libraryOnly })}
          >
            Public libraries
          </button>
        </div>
        {libraries.length > 0 && (
          <ul className="lib-status" aria-label="Library calendars">
            {libraries.map((l) => (
              <li key={l.id}>
                <span className={`lib-status__dot lib-status__dot--${l.status}`} aria-hidden="true" />
                {l.name}:{' '}
                {l.status === 'ok' ? `${l.count} upcoming ${l.count === 1 ? 'event' : 'events'} from its calendar` : 'calendar not reachable right now, showing sample library events'}
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      {sources.length > 0 && (
        <fieldset className="filters__group">
          <legend>Event sources</legend>
          <p className="hint" style={{ marginTop: 0 }}>Within about a 2-hour drive of Anderson, SC. Sample events fill in until sources connect.</p>
          <ul className="lib-status" aria-label="Event sources">
            {sources.map((s) => (
              <li key={s.id}>
                <span className={`lib-status__dot lib-status__dot--${s.status === 'ok' ? 'ok' : 'unavailable'}`} aria-hidden="true" />
                {s.name}: {statusText(s)}
              </li>
            ))}
          </ul>
        </fieldset>
      )}
    </div>
  )
}
