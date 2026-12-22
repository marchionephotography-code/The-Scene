import { Dices, ExternalLink, Heart, List, Map as MapIcon, MapPin, Send, Sparkles, UtensilsCrossed, X } from 'lucide-react'
import { ModeToggle } from './components/ModeToggle'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ActiveFilters } from './components/ActiveFilters'
import { CalendarView } from './components/CalendarView'
import { DateShortcuts } from './components/DateShortcuts'
import { EventCard } from './components/EventCard'
import { EventDetail } from './components/EventDetail'
import { EventPage } from './components/EventPage'
import { FilterPanel } from './components/FilterPanel'
import { LocationBar } from './components/LocationBar'
import { InstallPrompt } from './components/InstallPrompt'
import { LinkViewer } from './components/LinkViewer'
import { MapView } from './components/MapView'
import { Onboarding } from './components/Onboarding'
import { ProfileView } from './components/ProfileView'
import { MoodPicker } from './components/MoodPicker'
import { WeekendStrip } from './components/WeekendStrip'
import { SavedView } from './components/SavedView'
import { SearchPill } from './components/SearchPill'
import { LogoMark } from './components/LogoMark'
import { Sheet } from './components/Sheet'
import { TabBar, type Tab } from './components/TabBar'
import { APP_NAME } from './config'
import { fetchEvents, type EventFeed } from './data/eventSource'
import type { SceneEvent } from './types/event'
import { AREA } from './data/feeds/area'
import { ActivePlaces } from './components/ActivePlaces'
import { VenuePicker } from './components/VenuePicker'
import { ACTIVE_PLACES, ACTIVE_SEARCHES, HOLIDAY_PLACES, HOLIDAY_SEARCHES } from './data/activePlaces'
import { fetchTicketmasterEvent } from './data/feeds/ticketmaster'
import { applyWeather, fetchForecast, forecastFor, type Forecast } from './lib/weather'
import { setLinkViewer, type OutsideLink } from './lib/links'
import { personalize } from './lib/profile'
import { eventIdFromLocation, showEventInAddress } from './lib/eventLinks'
import { useProfile } from './hooks/useProfile'
import { useLocation } from './hooks/useLocation'
import { useSaved } from './hooks/useSaved'
import { FOOD_GUIDE } from './data/guides'
import { startOfDay, type CalendarMode } from './lib/calendar'
import {
  activeFilterCount,
  DATE_LABELS,
  DEFAULT_FILTERS,
  DISTANCE_OPTIONS,
  venuesFrom,
  MOODS,
  recommend,
  type Filters,
} from './lib/discovery'
import { withViewTransition } from './lib/motion'

type FeedState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; feed: EventFeed }

type OpenSheet = 'none' | 'where' | 'filters' | 'event'

const TAB_IDS: Tab[] = ['explore', 'calendar', 'saved', 'you']

function tabFromHash(): Tab {
  const h = window.location.hash.replace('#', '') as Tab
  return TAB_IDS.includes(h) ? h : 'explore'
}

function toDateInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function ideasLabel(n: number) {
  return n === 0 ? 'No ideas yet' : `Show ${n} ${n === 1 ? 'idea' : 'ideas'}`
}

export default function App() {
  const [now] = useState(() => new Date())
  const [feed, setFeed] = useState<FeedState>({ status: 'loading' })
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [sheet, setSheet] = useState<OpenSheet>('none')
  const [openEventId, setOpenEventId] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>(tabFromHash)
  const [calMode, setCalMode] = useState<CalendarMode>('week')
  const [calDay, setCalDay] = useState<Date>(() => startOfDay(new Date()))
  const location = useLocation()
  const saved = useSaved()
  const me = useProfile(saved)
  const [setupOpen, setSetupOpen] = useState(false)
  // Start from home base, if they set one, until they pick somewhere else.
  const homeLabel = me.profile.home?.label
  const { setManual } = location
  const startedHome = useRef(false)
  useEffect(() => {
    if (startedHome.current || !homeLabel || location.state.status !== 'unset') return
    startedHome.current = true
    setManual(homeLabel, me.profile.home!.point)
  }, [homeLabel, location.state.status, setManual, me.profile.home])
  const [showHidden, setShowHidden] = useState(false)
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null)
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 6000)
    return () => window.clearTimeout(t)
  }, [toast])
  const [view, setView] = useState<'list' | 'map'>('list')

  // Outside links open in an in-app page with a Back button. It takes a
  // history entry, so the phone's back gesture closes it too.
  const [outside, setOutside] = useState<OutsideLink | null>(null)
  useEffect(() => {
    setLinkViewer((l) => {
      try { window.history.pushState({ viewer: true }, '') } catch { /* history unavailable */ }
      setOutside(l)
    })
    const onPop = () => setOutside(null)
    window.addEventListener('popstate', onPop)
    return () => { setLinkViewer(null); window.removeEventListener('popstate', onPop) }
  }, [])
  const closeOutside = useCallback(() => {
    if ((window.history.state as { viewer?: boolean } | null)?.viewer) window.history.back()
    else setOutside(null)
  }, [])
  const [forecast, setForecast] = useState<Forecast | null>(null)

  // Forecast for where the viewer is (or the Upstate by default). If it
  // can't load, everything works the same, just without weather.
  const wxLat = location.point?.lat ?? AREA.center.lat
  const wxLng = location.point?.lng ?? AREA.center.lng
  useEffect(() => {
    const ctl = new AbortController()
    fetchForecast({ lat: wxLat, lng: wxLng }, ctl.signal).then(setForecast, () => {})
    return () => ctl.abort()
  }, [wxLat, wxLng])

  // Live sources search around the chosen city; with no city, across the
  // whole region (the Upstate plus Atlanta, Charlotte, Asheville, and more).
  const cityLat = location.point?.lat
  const cityLng = location.point?.lng
  const cityName = location.state.status === 'manual' || location.state.status === 'device' ? location.state.label : null
  const load = useCallback(() => {
    const area = cityLat !== undefined && cityLng !== undefined
      ? { name: cityName ?? 'Near you', center: { lat: cityLat, lng: cityLng }, radiusMiles: 60 }
      : undefined
    fetchEvents(now, area)
      .then((f) => setFeed({ status: 'ready', feed: f }))
      .catch(() => setFeed({ status: 'error', message: "We couldn't load events right now." }))
  }, [now, cityLat, cityLng, cityName])

  useEffect(load, [load])

  // Tabs live in the URL hash (#calendar, #saved) so they survive a reload.
  useEffect(() => {
    const onHash = () => setTab(tabFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const goTab = useCallback((t: Tab) => {
    withViewTransition(() => setTab(t))
    if (window.location.hash !== `#${t}`) history.replaceState(null, '', `#${t}`)
    window.scrollTo({ top: 0 })
  }, [])

  const retry = () => {
    setFeed({ status: 'loading' })
    load()
  }

  // The first load gets a short staggered entrance; after that, changes
  // animate through View Transitions instead.
  const [intro, setIntro] = useState(true)

  const update = useCallback(
    (next: (f: Filters) => Filters) => {
      const apply = () => {
        setIntro(false)
        setFilters(next)
      }
      // Inside an open sheet the grid is hidden behind it, so skip the transition.
      if (sheet === 'none') withViewTransition(apply)
      else apply()
    },
    [sheet],
  )
  const patch = useCallback((p: Partial<Filters>) => update((f) => ({ ...f, ...p })), [update])
  const reset = useCallback(() => update(() => DEFAULT_FILTERS), [update])
  const closeSheet = useCallback(() => {
    setSheet('none')
    showEventInAddress(null)
  }, [])
  // An event opens as its own page with a history entry, so Back (on screen
  // or the phone's back gesture) returns to exactly where you were.
  const pagePushed = useRef(false)
  const openEvent = useCallback((id: string) => {
    setOpenEventId(id)
    setSheet((s) => {
      if (s !== 'event' && !pagePushed.current) {
        try { window.history.pushState({ scenePage: true }, ''); pagePushed.current = true } catch { /* history unavailable */ }
      }
      return 'event'
    })
    showEventInAddress(id)
  }, [])
  const closeEventPage = useCallback(() => {
    if (pagePushed.current && (window.history.state as { scenePage?: boolean } | null)?.scenePage) window.history.back()
    else { pagePushed.current = false; closeSheet() }
  }, [closeSheet])
  useEffect(() => {
    const onPop = () => {
      const st = window.history.state as { scenePage?: boolean; viewer?: boolean } | null
      if (st?.scenePage || st?.viewer) return
      if (pagePushed.current) { pagePushed.current = false; closeSheet() }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [closeSheet])

  // Events opened from a shared link that aren't in this area's list.
  const [linkedExtra, setLinkedExtra] = useState<SceneEvent[]>([])
  const events = useMemo(
    () => (feed.status === 'ready' ? [...feed.feed.events, ...linkedExtra.filter((x) => !feed.feed.events.some((e) => e.id === x.id))] : []),
    [feed, linkedExtra],
  )
  // Ranked for this person: their likes first, their skips hidden.
  const personal = useMemo(
    () => personalize(applyWeather(recommend(events, filters, now, location.point ?? AREA.center), forecast), me.profile, events, showHidden),
    [events, filters, now, location.point, forecast, me.profile, showHidden],
  )
  const results = personal.recs
  const venueList = useMemo(() => venuesFrom(events, now), [events, now])
  const weekend = useMemo(
    () => personalize(applyWeather(recommend(events, { ...filters, date: { kind: 'weekend' } }, now, location.point ?? AREA.center), forecast), me.profile, events).recs,
    [events, filters, now, location.point, forecast, me.profile],
  )
  // Picking a mood or a date scrolls down to what it uncovered: the weekend
  // section for "This weekend", the list for everything else. Skipped when the
  // target already starts near the top of the screen.
  const resultsRef = useRef<HTMLElement>(null)
  const weekendRef = useRef<HTMLDivElement>(null)
  const reveal = useCallback((target: 'results' | 'weekend') => {
    // Wait two frames so the new content has rendered before measuring.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = (target === 'weekend' ? weekendRef.current : null) ?? resultsRef.current
      if (!el) return
      const bar = document.querySelector('.topbar')?.getBoundingClientRect().height ?? 0
      const top = el.getBoundingClientRect().top - bar - 12
      if (top < window.innerHeight * 0.25 && top > -40) return
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({ top: window.scrollY + top, behavior: reduce ? 'auto' : 'smooth' })
    }))
  }, [])

  /** Opens a random pick from the top of the list. */
  const surprise = () => {
    const pool = results.slice(0, 12)
    if (pool.length) openEvent(pool[Math.floor(Math.random() * pool.length)].event.id)
  }
  // The calendar picks its own days, so it ignores the date filter.
  const calendarItems = useMemo(
    () => recommend(events, { ...filters, date: { kind: 'any' } }, now, location.point ?? AREA.center),
    [events, filters, now, location.point],
  )
  const openEventData = events.find((e) => e.id === openEventId) ?? null

  // Arriving from a shared link (/e/<id>): open that event once events load.
  const linkedId = useRef(eventIdFromLocation())
  useEffect(() => {
    const id = linkedId.current
    if (!id || feed.status !== 'ready') return
    linkedId.current = null
    const gone = () => {
      showEventInAddress(null)
      setToast({ text: 'That event has ended or isn’t listed anymore. Here’s what else is on.' })
    }
    if (events.some((e) => e.id === id)) openEvent(id)
    else if (id.startsWith('tm-')) {
      fetchTicketmasterEvent(id).then((e) => {
        if (!e || new Date(e.end ?? e.start) < new Date()) return gone()
        setLinkedExtra((x) => [...x, e])
        openEvent(e.id)
      })
    } else gone()
  }, [feed.status, events, openEvent])

  const panelFilterCount =
    filters.categories.length +
    (filters.maxMiles !== DEFAULT_FILTERS.maxMiles ? 1 : 0) +
    (filters.price !== 'any' ? 1 : 0) +
    (filters.age !== 'any' ? 1 : 0) +
    (filters.libraryOnly ? 1 : 0)

  const isSample = feed.status === 'ready' && feed.feed.source !== 'live'
  const loc = location.state
  const place =
    loc.status === 'device' || loc.status === 'manual' ? loc.label
    : loc.status === 'locating' ? 'Finding you…'
    : null
  const mood = MOODS.find((m) => m.id === filters.mood)
  const pillDetail = [
    tab === 'calendar' ? 'Dates from your calendar' : filters.date.kind === 'any' ? 'Any time' : DATE_LABELS[filters.date.kind],
    mood ? mood.label : 'Any mood',
  ].join(' · ')
  const savedCount = saved.favorites.length + saved.wishlist.filter((w) => !w.done).length

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__inner">
          <div className="topbar__brand">
            <button
              type="button"
              className="brand"
              aria-label={`${APP_NAME}, go to home`}
              onClick={() => {
                goTab('explore')
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            >
              <LogoMark height={30} />
              <span>{APP_NAME}</span>
            </button>
            <div className="topbar__tools">
              {isSample && (
                <span className="badge-sample" title="These events are made up for the demo. Prices and times are not real.">
                  Sample data
                </span>
              )}
              <ModeToggle />
            </div>
          </div>
          {tab !== 'saved' && (
            <SearchPill
              place={filters.venue ? `At ${filters.venue}` : place}
              detail={pillDetail}
              filterCount={panelFilterCount}
              onOpenSearch={() => setSheet('where')}
              onOpenFilters={() => setSheet('filters')}
            />
          )}
          <TabBar tab={tab} savedCount={savedCount} onChange={goTab} />
        </div>
      </header>

      <main className="main">
        {feed.status === 'error' && (
          <div className="state" role="alert">
            <p className="state__title">Something went wrong</p>
            <p>{feed.message}</p>
            <button type="button" className="btn" onClick={retry}>Try again</button>
          </div>
        )}

        {tab === 'explore' && (
          <>
            <MoodPicker
              value={filters.mood}
              onChange={(m) => {
                patch({ mood: m })
                if (m) reveal('results')
              }}
            />

            <DateShortcuts
              value={filters.date}
              today={toDateInput(now)}
              onChange={(date) => {
                patch({ date })
                if (date.kind !== 'any') reveal(date.kind === 'weekend' ? 'weekend' : 'results')
              }}
            />

            <ActiveFilters filters={filters} onChange={patch} onReset={reset} />

            {!me.profile.onboarded && (
              <div className="setup-card">
                <span className="setup-card__icon" aria-hidden="true"><Sparkles size={22} strokeWidth={2.25} /></span>
                <div className="setup-card__text">
                  <p className="setup-card__title">Make The Scene yours</p>
                  <p className="setup-card__sub">Tell us what you love and what to skip. About a minute.</p>
                </div>
                <button type="button" className="btn" onClick={() => setSetupOpen(true)}>Set up</button>
                <button type="button" className="icon-btn setup-card__x" aria-label="Not now" onClick={() => me.update({ onboarded: true })}>
                  <X size={18} strokeWidth={2.25} aria-hidden="true" />
                </button>
              </div>
            )}

            {/* The weekend section stays when "This weekend" is picked: it's the
                weekend at a glance, with the forecast for each day. */}
            {feed.status === 'ready' && (filters.date.kind === 'any' || filters.date.kind === 'weekend') && (
              <div ref={weekendRef} className="weekend-anchor">
                <WeekendStrip
                  items={weekend}
                  forecast={forecast}
                  now={now}
                  onOpen={openEvent}
                  onSeeAll={() => {
                    if (filters.date.kind !== 'weekend') patch({ date: { kind: 'weekend' } })
                    reveal('results')
                  }}
                  onSeeDay={(day) => {
                    patch({ date: { kind: 'custom', from: day, to: day } })
                    reveal('results')
                  }}
                />
              </div>
            )}

            <section ref={resultsRef} aria-labelledby="results-heading" className="results" aria-busy={feed.status === 'loading'}>
              <div className="results__head">
                <h2 id="results-heading" className="results__heading">Ideas for you</h2>
                {feed.status === 'ready' && (
                  <span key={results.length} className="results__count">
                    {results.length} {results.length === 1 ? 'result' : 'results'}
                  </span>
                )}
              </div>
              {feed.status === 'ready' && results.length > 0 && (
                <div className="results__tools">
                  <div className="seg" role="group" aria-label="Show as">
                    <button type="button" aria-pressed={view === 'list'} onClick={() => withViewTransition(() => setView('list'))}>
                      <List size={16} strokeWidth={2.25} aria-hidden="true" /> List
                    </button>
                    <button type="button" aria-pressed={view === 'map'} onClick={() => withViewTransition(() => setView('map'))}>
                      <MapIcon size={16} strokeWidth={2.25} aria-hidden="true" /> Map
                    </button>
                  </div>
                  <button type="button" className="surprise" onClick={surprise}>
                    <Dices size={18} strokeWidth={2.25} aria-hidden="true" /> Surprise me
                  </button>
                </div>
              )}
              {feed.status === 'ready' && (personal.hiddenCount > 0 || showHidden) && (
                <p className="hidden-note">
                  {showHidden ? 'Showing everything, including what you skip.' : `${personal.hiddenCount} hidden based on what you skip.`}{' '}
                  <button type="button" className="link-btn" onClick={() => setShowHidden((v) => !v)}>{showHidden ? 'Hide them' : 'Show them'}</button>
                </p>
              )}
              {location.point === null && feed.status === 'ready' && (
                <button type="button" className="nudge" onClick={() => setSheet('where')}>
                  <MapPin size={16} strokeWidth={2.25} aria-hidden="true" />
                  Add your location to see what’s close by
                </button>
              )}
              {feed.status === 'ready' && filters.mood === 'active' && (
                <ActivePlaces heading="Places to get active, any day" places={ACTIVE_PLACES} searches={ACTIVE_SEARCHES} from={location.point ?? AREA.center} maxMiles={filters.maxMiles} />
              )}
              {feed.status === 'ready' && filters.mood === 'holiday' && (
                <ActivePlaces heading="Holiday light shows" note="Seasonal, and dates change each year. Check the site before you go." places={HOLIDAY_PLACES} searches={HOLIDAY_SEARCHES} from={location.point ?? AREA.center} maxMiles={filters.maxMiles} />
              )}
              {feed.status === 'ready' && (filters.mood === 'eat' || filters.categories.includes('food')) && (
                <a className="guide" href={FOOD_GUIDE.url} target="_blank" rel="noopener noreferrer">
                  <span className="guide__icon"><UtensilsCrossed size={20} strokeWidth={2.25} aria-hidden="true" /></span>
                  <span className="guide__text">
                    <span className="guide__title">{FOOD_GUIDE.title}</span>
                    <span className="guide__sub">{FOOD_GUIDE.blurb}</span>
                  </span>
                  <ExternalLink size={18} strokeWidth={2.25} className="guide__go" aria-hidden="true" />
                  <span className="sr-only">(opens {FOOD_GUIDE.name} in a new tab)</span>
                </a>
              )}

              {feed.status === 'loading' && (
                <ul className="grid" aria-label="Loading events">
                  {[0, 1, 2].map((i) => (
                    <li key={i} className="skeleton" aria-hidden="true">
                      <div className="skeleton__media" />
                      <div className="skeleton__line" />
                      <div className="skeleton__line skeleton__line--short" />
                    </li>
                  ))}
                </ul>
              )}

              {feed.status === 'ready' && results.length === 0 && (
                <div className="state" role="status">
                  {location.point && feed.feed.source === 'sample' && !feed.feed.sources.some((x) => x.kind === 'ticketing' && x.status === 'ok') ? (
                    <>
                      <p className="state__title">Nothing loaded for {place ?? 'this spot'} yet</p>
                      <p>
                        Events outside the Upstate come from Ticketmaster, which only connects on the live website.
                        Once the site is online, you’ll see concerts, games, and shows wherever you are.
                      </p>
                      <button type="button" className="btn" onClick={() => location.clear()}>Show all cities nearby</button>
                    </>
                  ) : (
                  <>
                  <p className="state__title">Nothing matches these filters</p>
                  <p>
                    {filters.maxMiles !== null
                      ? 'Try a wider distance or a different day.'
                      : 'Try a different day or fewer filters.'}
                  </p>
                  {activeFilterCount(filters) > 0 && (
                    <button type="button" className="btn" onClick={reset}>Reset filters</button>
                  )}
                  </>
                  )}
                </div>
              )}

              {feed.status === 'ready' && results.length > 0 && view === 'map' && (
                <MapView items={results} origin={location.point} center={location.point ?? AREA.center} onOpen={openEvent} />
              )}

              {feed.status === 'ready' && results.length > 0 && view === 'list' && (
                <ul className={`grid${intro ? ' grid--intro' : ''}`}>
                  {results.map((r, i) => (
                    <li
                      key={r.event.id}
                      style={{ viewTransitionName: `card-${r.event.id}`, '--i': i } as CSSProperties}
                    >
                      <EventCard
                        rec={r}
                        now={now}
                        favorite={saved.isFavorite(r.event.id)}
                        onToggleFavorite={() => saved.toggleFavorite(r.event.id)}
                        onOpen={() => openEvent(r.event.id)}
                        weather={forecastFor(r.event, forecast)}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {tab === 'calendar' && feed.status !== 'error' && (
          <CalendarView
            items={calendarItems}
            now={now}
            mode={calMode}
            selected={calDay}
            onMode={(m) => withViewTransition(() => setCalMode(m))}
            onSelect={(d) => withViewTransition(() => setCalDay(startOfDay(d)))}
            onOpen={openEvent}
          />
        )}

        {tab === 'you' && <ProfileView api={me} onRedoSetup={() => setSetupOpen(true)} />}

        {tab === 'saved' && (
          <SavedView saved={saved} events={events} onOpen={openEvent} onBrowse={() => goTab('explore')} />
        )}

        {tab === 'explore' && <InstallPrompt />}

        {isSample && (
          <p className="footnote">
            All events, venues, times, and prices shown are sample data for this demo. Real listings replace them as soon as a live source connects.
          </p>
        )}
      </main>

      <Sheet
        open={sheet === 'where'}
        title="Where & when"
        onClose={closeSheet}
        footer={
          <>
            <button type="button" className="link-btn" onClick={() => patch({ date: { kind: 'any' }, query: '' })}>
              Clear
            </button>
            <button type="button" className="btn btn--lg" onClick={closeSheet}>{ideasLabel(results.length)}</button>
          </>
        }
      >
        <section className="sheet__section">
          <h3 className="sheet__label">Where</h3>
          <LocationBar state={location.state} onUseDevice={location.requestDevice} onPickTown={location.setManual} onClear={location.clear} />
        </section>
        <section className="sheet__section">
          <h3 className="sheet__label">How far will you travel?</h3>
          <div className="chips">
            {DISTANCE_OPTIONS.map((mi) => {
              const on = filters.maxMiles === mi
              return (
                <button key={mi} type="button" className={`chip${on ? ' chip--on' : ''}`} aria-pressed={on} onClick={() => patch({ maxMiles: mi })}>
                  {mi === 250 ? 'Road trip (250 mi)' : `${mi} mi`}
                </button>
              )
            })}
            <button type="button" className={`chip${filters.maxMiles === null ? ' chip--on' : ''}`} aria-pressed={filters.maxMiles === null} onClick={() => patch({ maxMiles: null })}>
              Any distance
            </button>
          </div>
          {location.point === null && <p className="hint">Measured from Anderson, SC until you add where you are.</p>}
        </section>
        <section className="sheet__section">
          <h3 className="sheet__label">Pick a venue</h3>
          <VenuePicker venues={venueList} selected={filters.venue} onPick={(v) => { patch({ venue: v }); if (v) { setSheet('none'); reveal('results') } }} />
        </section>
        {tab !== 'calendar' && (
          <section className="sheet__section">
            <h3 className="sheet__label">When</h3>
            <DateShortcuts value={filters.date} today={toDateInput(now)} onChange={(date) => patch({ date })} wrap />
          </section>
        )}
        <section className="sheet__section">
          <h3 className="sheet__label"><label htmlFor="search">Anything specific?</label></h3>
          <input
            id="search"
            type="search"
            className="input"
            placeholder="Event, venue, or town"
            value={filters.query}
            onChange={(e) => patch({ query: e.target.value })}
          />
        </section>
      </Sheet>

      <Sheet
        open={sheet === 'filters'}
        title="Filters"
        onClose={closeSheet}
        footer={
          <>
            <button
              type="button"
              className="link-btn"
              onClick={() => patch({ categories: [], maxMiles: DEFAULT_FILTERS.maxMiles, price: 'any', age: 'any', libraryOnly: false, mood: null })}
            >
              Clear all
            </button>
            <button type="button" className="btn btn--lg" onClick={closeSheet}>
              {tab === 'calendar' ? 'Done' : ideasLabel(results.length)}
            </button>
          </>
        }
      >
        {tab === 'calendar' && (
          <section className="sheet__section">
            <h3 className="sheet__label">Mood</h3>
            <div className="chips">
              {MOODS.map((m) => {
                const on = filters.mood === m.id
                return (
                  <button key={m.id} type="button" className={`chip${on ? ' chip--on' : ''}`} aria-pressed={on} onClick={() => patch({ mood: on ? null : m.id })}>
                    {m.label}
                  </button>
                )
              })}
            </div>
          </section>
        )}
        <FilterPanel
          filters={filters}
          hasLocation={location.point !== null}
          onChange={patch}
          onSetLocation={() => setSheet('where')}
          libraries={feed.status === 'ready' ? feed.feed.libraries : []}
          sources={feed.status === 'ready' ? feed.feed.sources : []}
        />
      </Sheet>

      {sheet === 'event' && openEventData && (
      <EventPage
        pageKey={openEventData.id}
        title={openEventData.title}
        onBack={closeEventPage}
        footer={
          openEventData && (
            <>
              <button
                type="button"
                className={`fav-btn${saved.isFavorite(openEventData.id) ? ' fav-btn--on' : ''}`}
                aria-pressed={saved.isFavorite(openEventData.id)}
                onClick={() => saved.toggleFavorite(openEventData.id)}
              >
                <Heart size={20} strokeWidth={2.25} fill={saved.isFavorite(openEventData.id) ? 'currentColor' : 'none'} aria-hidden="true" />
                {saved.isFavorite(openEventData.id) ? 'Saved' : 'Save'}
              </button>
              <button
                type="button"
                className="btn btn--lg"
                onClick={() => {
                  const el = document.getElementById('invite')
                  el?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
                  window.setTimeout(() => document.getElementById('invite-message')?.focus({ preventScroll: true }), 450)
                }}
              >
                <Send size={18} strokeWidth={2.25} aria-hidden="true" /> Invite friends
              </button>
            </>
          )
        }
      >
        {openEventData && (
          <EventDetail
            key={openEventData.id}
            event={openEventData}
            saved={saved}
            allEvents={events}
            onOpenEvent={openEvent}
            moreLike={me.profile.moreLike.includes(openEventData.id)}
            onMoreLike={() => {
              const id = openEventData.id
              const on = me.profile.moreLike.includes(id)
              me.update({ moreLike: on ? me.profile.moreLike.filter((x) => x !== id) : [...me.profile.moreLike, id] })
              if (!on) setToast({ text: 'Got it. You’ll see more like this.' })
            }}
            onSeeVenue={() => {
              patch({ venue: openEventData.venue.replace(/\s*\((deck|main stage|back lot stage|sample)\)$/i, '') })
              closeEventPage()
              reveal('results')
            }}
            onNotForMe={() => {
              const id = openEventData.id
              const before = me.profile.hiddenEvents
              me.update({ hiddenEvents: [...before.filter((x) => x !== id), id], moreLike: me.profile.moreLike.filter((x) => x !== id) })
              closeEventPage()
              setToast({ text: 'Hidden. We’ll show fewer like this.', undo: () => me.update({ hiddenEvents: before }) })
            }}
          />
        )}
      </EventPage>
      )}
      <Onboarding
        open={setupOpen}
        api={me}
        onClose={() => setSetupOpen(false)}
        onDone={(home) => {
          setSetupOpen(false)
          if (home && !location.point) location.setManual(home.label, home.point)
          setToast({ text: me.profile.name ? `You’re all set, ${me.profile.name}.` : 'You’re all set.' })
        }}
      />
      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && <button type="button" className="toast__undo" onClick={() => { toast.undo!(); setToast(null) }}>Undo</button>}
        </div>
      )}
      {outside && <LinkViewer key={outside.href} link={outside} onBack={closeOutside} />}
    </div>
  )
}
