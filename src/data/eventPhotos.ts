/**
 * Category photos for event cards.
 *
 * Drop images into src/assets/events/ named by category, e.g. music.webp,
 * music-2.webp, food.webp. Each card picks one of its category's photos;
 * categories without a photo keep the generated cover art.
 *
 * These are mood photos for the category, not pictures of the specific event.
 */
import type { Category } from '../types/event'

const files = import.meta.glob<string>('../assets/events/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
  import: 'default',
})

const byCategory = new Map<string, string[]>()
for (const [path, url] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
  const name = path.split('/').pop()!.replace(/\.[a-z]+$/i, '')
  const category = name.replace(/-\d+$/, '').toLowerCase()
  byCategory.set(category, [...(byCategory.get(category) ?? []), url])
}

/** A photo for this category, chosen by `seed` so each event keeps the same one. */
export function photoFor(category: Category, seed: number): string | null {
  const list = byCategory.get(category)
  return list?.length ? list[seed % list.length] : null
}

/** The same stock photo an event's card shows when it has no picture of its own. */
export function stockPhotoForEvent(e: { id: string; title: string; category: Category }): string | null {
  let h = 0
  for (const ch of e.id + e.title) h = (h * 31 + ch.charCodeAt(0)) % 9973
  const seed = Number(e.id.match(/\d+/)?.[0] ?? h)
  return photoFor(e.category, seed) ?? moodPhoto(e.category, seed)
}

/* Mood photos for the full event page header, from the header photo set
   (src/assets/hero). They set the feel of the category; they are not
   pictures of the event, and the page says so to screen readers. */
const hero = import.meta.glob<string>('../assets/hero/hero-*-900.webp', { eager: true, import: 'default' })
const heroUrl = (n: number) => hero[`../assets/hero/hero-${String(n).padStart(2, '0')}-900.webp`]
const MOOD: Partial<Record<Category, number[]>> = {
  music: [1, 11], sports: [6], shows: [9, 1], arts: [4], food: [3, 7, 8], outdoors: [5, 12], family: [10],
}
function moodPhoto(category: Category, seed: number): string | null {
  const list = (MOOD[category] ?? [11]).map(heroUrl).filter(Boolean)
  return list.length ? list[seed % list.length] : null
}
