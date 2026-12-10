import { describe, expect, it } from 'vitest'
import type { SceneEvent } from '../types/event'
import { addMoodTags } from './moodTags'

const ev = (over: Partial<SceneEvent>): SceneEvent => ({
  id: 'x-1', title: 'Event', category: 'shows', tags: [], venue: 'V', town: 'Anderson, SC',
  location: { lat: 34.5, lng: -82.6 }, start: '2026-12-12T19:30:00', price: { min: null, max: null, status: 'missing' },
  age: 'all-ages', local: false, description: '', source: 'live', ...over,
})

describe('mood tags for live events', () => {
  it('marks hikes, tastings and farmers markets as chill', () => {
    for (const title of ['Guided Hike at Table Rock', 'Wine Tasting Thursday', 'Pendleton Farmers Market']) {
      expect(addMoodTags(ev({ title, start: '2026-12-12T10:00:00' })).tags).toContain('chill')
    }
  })
  it('marks an evening concert or comedy show as date night', () => {
    expect(addMoodTags(ev({ title: 'Caleb Lee Hutchinson', category: 'music' })).tags).toContain('date night')
    expect(addMoodTags(ev({ title: 'Stand-up Comedy Night', start: '2026-12-12T14:00:00' })).tags).toContain('date night')
  })
  it('marks pickleball, runs and paddles as get active', () => {
    for (const title of ['Open Pickleball Night', 'Reindeer Run 5K', 'Sunset Kayak Paddle']) {
      expect(addMoodTags(ev({ title, category: 'outdoors' })).tags).toContain('active')
    }
  })
  it('never marks a kids event as date night', () => {
    const t = addMoodTags(ev({ title: 'Kids Movie Night', category: 'shows', description: 'For ages 5-10' })).tags
    expect(t).not.toContain('date night')
    expect(t).toContain('family')
  })
})

describe('holiday lights', () => {
  it('marks light shows and tree lightings as holiday', () => {
    for (const title of ['Roper Mountain Holiday Lights', 'Downtown Christmas Tree Lighting', 'Festival of Lights']) {
      expect(addMoodTags(ev({ title })).tags).toContain('holiday')
    }
  })
})

describe('laugh', () => {
  it('marks comedy shows and comedy clubs as funny', () => {
    expect(addMoodTags(ev({ title: 'Nate Jackson Live' , venue: 'Greenville Comedy Zone' })).tags).toContain('funny')
    expect(addMoodTags(ev({ title: 'Saturday Improv Showcase' })).tags).toContain('funny')
  })
})
