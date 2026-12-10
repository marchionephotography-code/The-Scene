/**
 * Always-open places to get moving in the Upstate. Shown with the
 * "Get active" mood next to live events. Links open a map search by name,
 * so they stay right even if a pin is a little off.
 */
import type { GeoPoint } from '../types/event'

export interface ActivePlace {
  name: string
  town: string
  kind: 'Walk' | 'Hike' | 'Trail' | 'Paddle'
  blurb: string
  location: GeoPoint
}

export const ACTIVE_PLACES: ActivePlace[] = [
  { name: 'Falls Park on the Reedy', town: 'Greenville', kind: 'Walk', blurb: 'Riverwalk, waterfall and the Liberty Bridge downtown.', location: { lat: 34.8445, lng: -82.401 } },
  { name: 'Swamp Rabbit Trail', town: 'Greenville to Travelers Rest', kind: 'Trail', blurb: '22 flat miles to walk, run or bike.', location: { lat: 34.8606, lng: -82.4146 } },
  { name: 'Lake Conestee Nature Preserve', town: 'Greenville', kind: 'Walk', blurb: 'Boardwalks and easy trails along the Reedy.', location: { lat: 34.7726, lng: -82.3462 } },
  { name: 'Paris Mountain State Park', town: 'Greenville', kind: 'Hike', blurb: 'Wooded trails and a lake close to town.', location: { lat: 34.9306, lng: -82.3682 } },
  { name: 'Table Rock State Park', town: 'Pickens', kind: 'Hike', blurb: 'The big climb with the big view.', location: { lat: 35.0331, lng: -82.7 } },
  { name: 'Jones Gap State Park', town: 'Marietta', kind: 'Hike', blurb: 'Mountain river trail with waterfalls.', location: { lat: 35.1237, lng: -82.5726 } },
  { name: 'Clemson Experimental Forest', town: 'Clemson', kind: 'Trail', blurb: 'Miles of trails for hiking and biking.', location: { lat: 34.7347, lng: -82.8337 } },
  { name: 'Issaqueena Falls', town: 'Walhalla', kind: 'Walk', blurb: 'Short walk to a 100-foot waterfall.', location: { lat: 34.8085, lng: -83.1243 } },
  { name: 'Lake Hartwell', town: 'Anderson', kind: 'Paddle', blurb: 'Kayak, paddleboard or walk the shoreline.', location: { lat: 34.5357, lng: -82.8044 } },
]

/** Quick searches for things that are everywhere: courts, trails, paths. */
export const ACTIVE_SEARCHES = [
  { label: 'Pickleball courts', query: 'pickleball courts' },
  { label: 'Hiking trails', query: 'hiking trails' },
  { label: 'Walking paths', query: 'walking trails and greenways' },
] as const

export function placeMapHref(p: ActivePlace): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.town}, SC`)}`
}

export function searchNearHref(query: string, near: GeoPoint): string {
  return `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${near.lat},${near.lng},12z`
}
