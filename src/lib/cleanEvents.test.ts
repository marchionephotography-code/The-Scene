import { describe, expect, it } from 'vitest'
import type { SceneEvent } from '../types/event'
import { cleanEvents, readStatus, sameEvent, titleSimilarity } from './cleanEvents'
import { tmStatus } from '../data/feeds/ticketmaster'

const base: SceneEvent = {
  id: 'a', title: 'Jazz on the Lawn', category: 'music', tags: [], venue: 'Amphitheater Commons', town: 'Anderson, SC',
  location: { lat: 34.5, lng: -82.65 }, start: '2026-11-14T19:00:00-05:00', price: { min: null, max: null, status: 'confirmed' },
  age: 'all-ages', local: true, description: 'Bring a blanket.', source: 'live',
}
const ev = (p: Partial<SceneEvent>): SceneEvent => ({ ...base, ...p })

describe('event status', () => {
  it('reads Ticketmaster codes', () => {
    expect(tmStatus('cancelled')).toBe('cancelled')
    expect(tmStatus('canceled')).toBe('cancelled')
    expect(tmStatus('postponed')).toBe('postponed')
    expect(tmStatus('onsale')).toBe('scheduled')
  })
  it('reads and removes notes in titles', () => {
    expect(readStatus(ev({ title: 'POSTPONED: Jazz on the Lawn' }))).toMatchObject({ title: 'Jazz on the Lawn', status: 'postponed' })
    expect(readStatus(ev({ title: 'Jazz on the Lawn (Cancelled)' }))).toMatchObject({ title: 'Jazz on the Lawn', status: 'cancelled' })
    expect(readStatus(ev({ title: 'Jazz on the Lawn - RESCHEDULED' })).status).toBe('rescheduled')
    expect(readStatus(base)).toBe(base)
  })
})

describe('near-duplicates', () => {
  it('scores similar titles', () => {
    expect(titleSimilarity('Jazz on the Lawn', 'Jazz on the Lawn – Free Concert')).toBeGreaterThanOrEqual(0.6)
    expect(titleSimilarity('Jazz on the Lawn', 'Bluegrass on the Porch')).toBeLessThan(0.6)
  })
  it('matches the same show at nearly the same time and place', () => {
    expect(sameEvent(base, ev({ id: 'b', title: 'Jazz On The Lawn: Live', start: '2026-11-14T19:30:00-05:00' }))).toBe(true)
    expect(sameEvent(base, ev({ id: 'c', start: '2026-11-15T19:00:00-05:00' }))).toBe(false)
    expect(sameEvent(base, ev({ id: 'd', location: { lat: 34.85, lng: -82.39 }, venue: 'Other Place' }))).toBe(false)
  })
})

describe('cleanEvents', () => {
  it('drops cancelled events, merges duplicates, keeps the richer copy and any warning', () => {
    const out = cleanEvents([
      base,
      ev({ id: 'tm', title: 'Jazz on the Lawn – Free Concert', image: 'https://x/y.jpg', start: '2026-11-14T19:15:00-05:00' }),
      ev({ id: 'pp', title: 'POSTPONED: Jazz on the Lawn' }),
      ev({ id: 'gone', title: 'Trivia Night (CANCELLED)', venue: 'Taproom', location: { lat: 34.6, lng: -82.8 } }),
    ])
    expect(out).toHaveLength(1)
    expect(out[0].id).toBe('tm')
    expect(out[0].status).toBe('postponed')
  })
})

describe('same-day showings', () => {
  const base = cleanEvents([])
  it('combines one event that runs several times a day into one with all its times', () => {
    const mk = (id: string, start: string): SceneEvent => ({
      id, title: 'Planetarium Show', category: 'family', tags: [], venue: 'Roper Mountain', town: 'Greenville, SC',
      location: { lat: 34.8, lng: -82.3 }, start, price: { min: null, max: null, status: 'missing' }, age: 'family',
      local: true, description: 'Stars.', source: 'live',
    })
    const out = cleanEvents([mk('lib-1', '2026-12-12T15:00:00Z'), mk('lib-2', '2026-12-12T17:00:00Z'), mk('lib-3', '2026-12-12T15:30:00Z')])
    expect(base).toEqual([])
    expect(out).toHaveLength(1)
    expect(out[0].start).toBe('2026-12-12T15:00:00Z')
    expect(out[0].showtimes).toEqual(['2026-12-12T15:00:00Z', '2026-12-12T15:30:00Z', '2026-12-12T17:00:00Z'])
  })
})

describe('stand-in images', () => {
  it('drops a picture that a site reuses on several different events', () => {
    const mk = (id: string, title: string, image: string): SceneEvent => ({
      id, title, category: 'family', tags: [], venue: 'Library', town: 'Anderson, SC', location: { lat: 34.5, lng: -82.6 },
      start: `2026-12-1${id.slice(-1)}T15:00:00Z`, price: { min: null, max: null, status: 'missing' }, age: 'family',
      local: true, description: 'x', source: 'live', image,
    })
    const swirl = 'https://lib.org/wp-content/uploads/swirl-768x480.jpg'
    const out = cleanEvents([
      mk('lib-1', 'Story Time', swirl), mk('lib-2', 'Lego Club', 'https://lib.org/wp-content/uploads/swirl.jpg'),
      mk('lib-3', 'Book Club', swirl), mk('lib-4', 'Craft Hour', 'https://lib.org/craft.jpg'),
    ])
    expect(out.filter((e) => e.image).map((e) => e.id)).toEqual(['lib-4'])
    const two = cleanEvents([mk('lib-5', 'Yoga', 'https://lib.org/a.jpg'), mk('lib-6', 'Chess', 'https://lib.org/a.jpg')])
    expect(two.every((e) => !e.image)).toBe(true)
  })
})
