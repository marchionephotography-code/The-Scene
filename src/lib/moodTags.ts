/**
 * Live listings don't say "chill" or "date night", so we read the title,
 * description, category and time and add those mood tags ourselves.
 */
import type { SceneEvent } from '../types/event'

const CHILL = /\b(hik(e|es|ing)|trail|nature|garden|botanical|park walk|walk|farmers'? market|market|tasting|wine|winery|vineyard|brewery|beer|cider|coffee|tea|yoga|meditat|book club|acoustic|jazz|bluegrass|folk|gallery|art walk|museum|exhibit|picnic|sunset|lake|kayak|paddle|stargaz|planetarium|craft|pottery|painting)\b/i
const DATE = /\b(concert|live music|jazz|symphony|orchestra|opera|ballet|theat(er|re)|musical|broadway|comedy|comedian|improv|stand-?up|wine|tasting|winery|vineyard|cocktail|dinner|supper|chef|gallery|art walk|candle ?light|dance|salsa|swing|sunset|cooking class|pottery|paint (and|&) sip|sip (and|&) paint|film|movie|screening|drag)\b/i
const ACTIVE = /\b(pickleball|tennis|hik(e|es|ing)|trail run|run|runs|running|5k|10k|half marathon|marathon|race|walk|bike|biking|cycling|ride|yoga|pilates|zumba|fitness|workout|bootcamp|climb|climbing|bouldering|kayak|paddle|canoe|swim|disc golf|golf|skate|skating|ski|dance class|line dancing)\b/i
const HOLIDAY = /\b(christmas|xmas|holiday lights?|lights? show|festival of lights|winter lights|garden lights|light(s|ing)? (up|display|trail|walk|drive)|drive-?thru lights|tree lighting|santa|winter wonderland|nutcracker|carol(s|ing)?|jingle|hanukkah|menorah|kwanzaa|polar express|gingerbread|ice skating|ice on main)\b/i
const FUNNY = /\b(comedy|comedian|comedians|comic|stand-?up|improv|sketch|funny|laugh(s|ing)?|roast|open mic comedy|comedy (club|zone|house|bar|night)|funny bone|punchline|drag brunch)\b/i
const FAMILY = /\b(kids?|children|toddler|storytime|story time|family|teens?|tween|ages \d|grades? \d|preschool|homeschool|baby|babies|lego)\b/i

const isFamily = (e: SceneEvent, text: string) =>
  e.category === 'family' || e.age === 'family' || e.tags.includes('family') || FAMILY.test(text)

export function addMoodTags(e: SceneEvent): SceneEvent {
  const text = `${e.title} ${e.venue} ${e.description} ${(e.details ?? []).join(' ')}`
  const tags = new Set(e.tags)
  const family = isFamily(e, text)
  const hour = new Date(e.start).getHours()

  if (CHILL.test(text) || e.category === 'outdoors' || e.category === 'arts') tags.add('chill')
  if (ACTIVE.test(text)) tags.add('active')
  if (HOLIDAY.test(text)) tags.add('holiday')
  if (FUNNY.test(text)) tags.add('funny')

  if (!family) {
    const evening = hour >= 17
    const grownUpShow = (e.category === 'music' || e.category === 'shows') && e.age !== 'family'
    if (DATE.test(text) || (grownUpShow && evening) || (e.category === 'food' && evening)) tags.add('date night')
  } else {
    tags.add('family')
  }
  return tags.size === e.tags.length ? e : { ...e, tags: [...tags] }
}
