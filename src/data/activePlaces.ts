/**
 * Always-open places to get moving in the Upstate. Shown with the
 * "Get active" mood next to live events. Links open a map search by name,
 * so they stay right even if a pin is a little off.
 */
import type { GeoPoint } from '../types/event'

export interface ActivePlace {
  name: string
  town: string
  kind: string
  blurb: string
  location: GeoPoint
}

export const ACTIVE_PLACES: ActivePlace[] = [
  { name: 'Falls Park on the Reedy', town: 'Greenville, SC', kind: 'Walk', blurb: 'Riverwalk, waterfall and the Liberty Bridge downtown.', location: { lat: 34.8445, lng: -82.401 } },
  { name: 'Swamp Rabbit Trail', town: 'Greenville to Travelers Rest, SC', kind: 'Trail', blurb: '22 flat miles to walk, run or bike.', location: { lat: 34.8606, lng: -82.4146 } },
  { name: 'Lake Conestee Nature Preserve', town: 'Greenville, SC', kind: 'Walk', blurb: 'Boardwalks and easy trails along the Reedy.', location: { lat: 34.7726, lng: -82.3462 } },
  { name: 'Paris Mountain State Park', town: 'Greenville, SC', kind: 'Hike', blurb: 'Wooded trails and a lake close to town.', location: { lat: 34.9306, lng: -82.3682 } },
  { name: 'Table Rock State Park', town: 'Pickens, SC', kind: 'Hike', blurb: 'The big climb with the big view.', location: { lat: 35.0331, lng: -82.7 } },
  { name: 'Jones Gap State Park', town: 'Marietta, SC', kind: 'Hike', blurb: 'Mountain river trail with waterfalls.', location: { lat: 35.1237, lng: -82.5726 } },
  { name: 'Clemson Experimental Forest', town: 'Clemson, SC', kind: 'Trail', blurb: 'Miles of trails for hiking and biking.', location: { lat: 34.7347, lng: -82.8337 } },
  { name: 'Issaqueena Falls', town: 'Walhalla, SC', kind: 'Walk', blurb: 'Short walk to a 100-foot waterfall.', location: { lat: 34.8085, lng: -83.1243 } },
  { name: 'Lake Hartwell', town: 'Anderson, SC', kind: 'Paddle', blurb: 'Kayak, paddleboard or walk the shoreline.', location: { lat: 34.5357, lng: -82.8044 } },
]

/** Quick searches for things that are everywhere: courts, trails, paths. */
export interface PlaceSearch { label: string; query: string }

export const ACTIVE_SEARCHES: PlaceSearch[] = [
  { label: 'Pickleball courts', query: 'pickleball courts' },
  { label: 'Hiking trails', query: 'hiking trails' },
  { label: 'Walking paths', query: 'walking trails and greenways' },
]

/** Seasonal light shows. Dates change each year, so cards say to check before going. */
export const HOLIDAY_PLACES: ActivePlace[] = [
  { name: 'Roper Mountain Holiday Lights', town: 'Greenville, SC', kind: 'Drive-through', blurb: 'Drive the mountain through the light show.', location: { lat: 34.8256, lng: -82.2949 } },
  { name: 'Hollywild Holiday Lights', town: 'Wellford, SC', kind: 'Drive-through', blurb: 'Light trail through the animal park.', location: { lat: 35.0143, lng: -82.0759 } },
  { name: 'Ice on Main', town: 'Greenville, SC', kind: 'Skate', blurb: 'Outdoor ice skating downtown.', location: { lat: 34.8517, lng: -82.3988 } },
  { name: 'Winter Lights at the NC Arboretum', town: 'Asheville, NC', kind: 'Walk', blurb: 'A walking trail of lights in the gardens.', location: { lat: 35.4997, lng: -82.6086 } },
  { name: 'Christmas at Biltmore', town: 'Asheville, NC', kind: 'Tour', blurb: 'The house dressed for the holidays.', location: { lat: 35.5405, lng: -82.5525 } },
  { name: 'Garden Lights, Holiday Nights', town: 'Atlanta, GA', kind: 'Walk', blurb: 'Atlanta Botanical Garden lit up at night.', location: { lat: 33.79, lng: -84.3728 } },
]

export const HOLIDAY_SEARCHES: PlaceSearch[] = [
  { label: 'Christmas lights', query: 'christmas light display' },
  { label: 'Tree lightings', query: 'christmas tree lighting' },
]

export function placeMapHref(p: ActivePlace): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, ${p.town}`)}`
}

export function searchNearHref(query: string, near: GeoPoint): string {
  return `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${near.lat},${near.lng},12z`
}
