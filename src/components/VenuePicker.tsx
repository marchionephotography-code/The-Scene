import { useMemo, useState } from 'react'
import { MapPin, X } from 'lucide-react'
import type { VenueCount } from '../lib/discovery'

interface Props {
  venues: VenueCount[]
  selected: string | null | undefined
  onPick: (venue: string | null) => void
}

/** Pick one venue to see only its events. Type to narrow the list. */
export function VenuePicker({ venues, selected, onPick }: Props) {
  const [text, setText] = useState('')
  const shown = useMemo(() => {
    const q = text.trim().toLowerCase()
    const list = q ? venues.filter((v) => `${v.name} ${v.town}`.toLowerCase().includes(q)) : venues
    return list.slice(0, 12)
  }, [venues, text])

  return (
    <div className="venuepick">
      {selected && (
        <p className="venuepick__on">
          Showing only <b>{selected}</b>
          <button type="button" className="link-btn" onClick={() => onPick(null)}>
            <X size={14} strokeWidth={2.5} aria-hidden="true" /> Show all venues
          </button>
        </p>
      )}
      <label className="sr-only" htmlFor="venue-search">Search venues</label>
      <input
        id="venue-search"
        className="venuepick__input"
        type="search"
        placeholder="Pour House, Dock Street, Peace Center…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        autoComplete="off"
      />
      {shown.length > 0 ? (
        <ul className="venuepick__list">
          {shown.map((v) => {
            const on = selected === v.name
            return (
              <li key={`${v.name}-${v.town}`}>
                <button type="button" className={`venuepick__item${on ? ' venuepick__item--on' : ''}`} aria-pressed={on} onClick={() => onPick(on ? null : v.name)}>
                  <MapPin size={15} strokeWidth={2.25} aria-hidden="true" />
                  <span className="venuepick__name">{v.name}</span>
                  <span className="venuepick__meta">{v.town} · {v.count} {v.count === 1 ? 'event' : 'events'}</span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="hint">{text.trim() ? `No venues match “${text.trim()}” in the events loaded right now.` : 'Venues show up here once events load.'}</p>
      )}
    </div>
  )
}
