import {
  Laugh,
  Leaf,
  Palette,
  PartyPopper,
  Footprints,
  Music,
  Sparkles,
  TreePine,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react'
import type { UIEvent } from 'react'
import { inHolidaySeason, MOODS, type MoodId } from '../lib/discovery'
import { HeroRotator } from './HeroRotator'

const ICONS: Record<MoodId, LucideIcon> = {
  holiday: TreePine,
  chill: Leaf,
  lively: PartyPopper,
  laugh: Laugh,
  creative: Palette,
  active: Footprints,
  family: Users,
  date: Sparkles,
  eat: UtensilsCrossed,
}

/** Holiday lights only shows in season (checked when the app loads). */
const SHOWN_MOODS = MOODS.filter((m) => m.id !== 'holiday' || inHolidaySeason(new Date()))

interface Props {
  value: MoodId | null
  onChange: (mood: MoodId | null) => void
}

export function MoodPicker({ value, onChange }: Props) {
  return (
    <section aria-labelledby="mood-heading" className="moods">
      {/* Hero v2: a Tile S collage. The photo sits in one big quarter-round tile,
          with brand-color tiles carrying the headline and two small icons. */}
      <div className="collage">
        <div className="collage__photo">
          <HeroRotator />
        </div>
        <div className="collage__tile collage__tile--a" aria-hidden="true">
          <Music size={30} strokeWidth={2.25} />
        </div>
        <div className="collage__tile collage__tile--b" aria-hidden="true">
          <Sparkles size={30} strokeWidth={2.25} />
        </div>
        <div className="collage__head">
          <h1 id="mood-heading" className="title collage__title">What do you feel like doing?</h1>
          <p className="collage__sub">Find something fun nearby, then plan it together.</p>
        </div>
      </div>
      <div
        className={`moods__grid${value ? ' has-pick' : ''}`}
        onScroll={(e: UIEvent<HTMLDivElement>) => {
          // Drop the "more this way" fade once the row is scrolled to its end.
          const el = e.currentTarget
          el.toggleAttribute('data-at-end', el.scrollLeft + el.clientWidth >= el.scrollWidth - 4)
        }}
      >
        {SHOWN_MOODS.map((m) => {
          const on = value === m.id
          const Icon = ICONS[m.id]
          return (
            <button
              key={m.id}
              type="button"
              className={`mood mood--${m.id}${on ? ' mood--on' : ''}`}
              aria-pressed={on}
              onClick={() => onChange(on ? null : m.id)}
            >
              <span className="mood__tile">
                <Icon size={26} strokeWidth={2} aria-hidden="true" />
              </span>
              <span className="mood__label">{m.label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
