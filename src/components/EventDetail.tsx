import { ArrowRight, Check, Copy, ExternalLink, Mail, MessageCircle, Plus, Share2, ThumbsDown, ThumbsUp } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Saved } from '../hooks/useSaved'
import { CATEGORIES } from '../lib/discovery'
import { formatPriceRange, PRICE_STATUS_LABEL } from '../lib/money'
import { appHref, buildShareText, detectPlatform, formatShareWhen, mailtoHref, PASTE_TARGETS, socialTargets } from '../lib/share'
import type { SceneEvent } from '../types/event'
import { eventUrl } from '../lib/eventLinks'
import { useVenuePhoto } from '../lib/venuePhoto'
import { stockPhotoForEvent } from '../data/eventPhotos'
import { GroupText } from './GroupText'
import { PlanTools } from './PlanTools'
import { ReportProblem } from './ReportProblem'

const AGE_TEXT = { 'all-ages': 'All ages', family: 'Family friendly', '18+': '18+', '21+': '21+' } as const

/** Where a listing came from, shown under the event (Ticketmaster's terms ask for credit). */
function siteName(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}

function sourceCredit(e: SceneEvent): string {
  if (e.source === 'sample') return 'Sample listing for the demo, not a real event.'
  if (e.id.startsWith('tm-')) return 'Listing and tickets from Ticketmaster.'
  if (e.id.startsWith('sg-')) return 'Listing and tickets from SeatGeek.'
  if (e.id.startsWith('lx-clemson')) return 'From the Clemson University events calendar.'
  if (e.host) return `Hosted by ${e.host.name}. From their events calendar.`
  return 'From the organizer’s calendar.'
}

interface Props {
  event: SceneEvent
  saved: Saved
  allEvents: SceneEvent[]
  onOpenEvent: (id: string) => void
  moreLike: boolean
  onMoreLike: () => void
  onNotForMe: () => void
  /** Show only this event's venue in the list. */
  onSeeVenue?: () => void
}

/** Body of the event sheet: details, save actions, and sharing. */
export function EventDetail({ event, saved, allEvents, onOpenEvent, moreLike, onMoreLike, onNotForMe, onSeeVenue }: Props) {
  const [message, setMessage] = useState(() => buildShareText(event, undefined, eventUrl(event.id)))
  const [copied, setCopied] = useState(false)
  const [pastedFor, setPastedFor] = useState<string | null>(null)
  const [textOpen, setTextOpen] = useState(false)
  const [photoFailed, setPhotoFailed] = useState(false)
  const venue = useVenuePhoto(event)
  const photoSrc = event.image ?? venue?.url ?? stockPhotoForEvent(event) ?? undefined
  /** Set when an app link didn't open (app not installed), to offer the website. */
  const [fallback, setFallback] = useState<{ label: string; href: string } | null>(null)
  const [platform] = useState(() => detectPlatform())
  const messageId = 'invite-message'
  const wish = saved.onWishlist(event.id)
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 2200)
    return () => window.clearTimeout(t)
  }, [copied])

  useEffect(() => {
    if (!pastedFor) return
    const t = window.setTimeout(() => setPastedFor(null), 6000)
    return () => window.clearTimeout(t)
  }, [pastedFor])

  /** Copy the message, then let the link open the app (runs inside the click). */
  const copyThenOpen = (t: (typeof PASTE_TARGETS)[number]) => {
    setFallback(null)
    navigator.clipboard?.writeText(message).then(
      () => setPastedFor(t.label),
      () => setPastedFor(null),
    )
    if (platform !== 'ios') return
    // If the page is still showing after a moment, the app isn't installed.
    window.setTimeout(() => {
      if (document.visibilityState === 'visible') setFallback({ label: t.label, href: t.href })
    }, 1500)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message)
      setCopied(true)
    } catch {
      // Clipboard blocked: select the text so the person can copy it by hand.
      const el = document.getElementById(messageId) as HTMLTextAreaElement | null
      el?.select()
    }
  }

  const nativeShare = async () => {
    try {
      const url = eventUrl(event.id)
      await navigator.share(url ? { title: event.title, text: message.replace(url, '').trim(), url } : { title: event.title, text: message })
    } catch {
      // Cancelled or not allowed; nothing to do.
    }
  }

  const category = CATEGORIES.find((c) => c.id === event.category)!.label

  return (
    <div className="detail">
      {photoSrc && !photoFailed && (
        <figure className="detail__photo">
          <img src={photoSrc} alt="" referrerPolicy="no-referrer" decoding="async" onError={() => setPhotoFailed(true)} />
          {event.image ? (
            <figcaption className="sr-only">Photo from {event.id.startsWith('tm-') ? 'Ticketmaster' : event.host?.name ?? 'the organizer'}</figcaption>
          ) : venue ? (
            <figcaption className="detail__credit">
              Photo of {event.venue}
              {venue.credit.length > 0 && <> by {venue.credit.slice(0, 2).map((c, i) => (
                <span key={c.name}>{i > 0 && ', '}{c.uri ? <a href={c.uri} target="_blank" rel="noopener noreferrer">{c.name}</a> : c.name}</span>
              ))}</>} · Google Maps
            </figcaption>
          ) : (
            <figcaption className="sr-only">Illustrative photo, not from this event</figcaption>
          )}
        </figure>
      )}
      <section className="detail__info">
        <p className="detail__cat">{category}{event.local ? ' · Local pick' : ''}</p>
        <h3 className="detail__title">{event.title}</h3>
        {event.status === 'postponed' && (
          <p className="detail__status" role="note"><strong>Postponed.</strong> The organizer hasn’t set a new date yet. Check their page before you go.</p>
        )}
        {event.status === 'rescheduled' && (
          <p className="detail__status" role="note"><strong>Rescheduled.</strong> This is the new date. Tickets for the old date usually still work.</p>
        )}
        <p className="detail__line detail__line--strong">{formatShareWhen(event.start)}</p>
        {event.showtimes && event.showtimes.length > 1 && (
          <div className="detail__times">
            <p className="detail__times-label">{event.showtimes.length} times this day</p>
            <ul className="detail__times-list">
              {event.showtimes.map((t) => (
                <li key={t}>{new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="detail__line">{event.venue} · {event.town}</p>
        {onSeeVenue && (
          <button type="button" className="venue-link" onClick={onSeeVenue}>
            More at {event.venue.replace(/\s*\((deck|main stage|back lot stage|sample)\)$/i, '')} <ArrowRight size={14} strokeWidth={2.5} aria-hidden="true" />
          </button>
        )}
        <p className="detail__line">
          <strong>{formatPriceRange(event.price)}</strong>{' '}
          {event.price.status !== 'missing' && <span className={`status status--${event.price.status}`}>{PRICE_STATUS_LABEL[event.price.status]}</span>}
          {' · '}{AGE_TEXT[event.age]}
        </p>
        {event.url && (
          <a className="btn btn--lg detail__go detail__go--top" href={event.url} target="_blank" rel="noopener noreferrer">
            {event.id.startsWith('tm-') || event.id.startsWith('sg-') ? 'Tickets and full details' : 'Full event details'}
            <ExternalLink size={16} strokeWidth={2.25} aria-hidden="true" />
          </a>
        )}
        {event.url && <p className="detail__web">Opens the event on {siteName(event.url)}</p>}
        <div className="detail__about">
          <h4 className="detail__about-title">About this event</h4>
          {(event.details && event.details.length > 0 ? event.details : [event.description]).map((para, i) => (
            <p key={i} className="detail__desc">{para}</p>
          ))}
          {event.url && (
            <a className="detail__more" href={event.url} target="_blank" rel="noopener noreferrer">
              Read more on {siteName(event.url)}
              <ExternalLink size={14} strokeWidth={2.25} aria-hidden="true" />
            </a>
          )}
        </div>
        <div className="detail__links">
          {event.address && <p className="detail__web">{event.address}</p>}
        </div>
        <p className="detail__source">{sourceCredit(event)}</p>
      </section>

      <div className="detail__taste" role="group" aria-label="Tune your picks">
        <button type="button" className={`taste-btn${moreLike ? ' taste-btn--on' : ''}`} aria-pressed={moreLike} onClick={onMoreLike}>
          <ThumbsUp size={17} strokeWidth={2.25} aria-hidden="true" /> More like this
        </button>
        <button type="button" className="taste-btn" onClick={onNotForMe}>
          <ThumbsDown size={17} strokeWidth={2.25} aria-hidden="true" /> Not for me
        </button>
      </div>

      <div className="detail__save">
        <button type="button" className={`save-btn${wish ? ' save-btn--on' : ''}`} aria-pressed={wish} onClick={() => saved.toggleWishEvent(event.id, event.title)}>
          {wish ? <Check size={18} strokeWidth={2.5} aria-hidden="true" /> : <Plus size={18} strokeWidth={2.5} aria-hidden="true" />}
          {wish ? 'On your wish list' : 'Add to wish list'}
        </button>
      </div>

      <PlanTools
        event={event}
        allEvents={allEvents}
        onOpenEvent={onOpenEvent}
        onAddToMessage={(line) => setMessage((m) => (m.includes(line) ? m : `${m.trimEnd()}\n\n${line}`))}
      />

      <section id="invite" className="detail__share" aria-labelledby={`${messageId}-h`}>
        <h3 id={`${messageId}-h`} className="sheet__label">Invite friends</h3>
        <label className="field-label" htmlFor={messageId}>Message (you can edit it)</label>
        <textarea
          id={messageId}
          className="input input--area"
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />

        <div className="share-main">
          {canNativeShare && (
            <button type="button" className="share-btn share-btn--lead" onClick={nativeShare}>
              <span className="share-btn__icon"><Share2 size={20} strokeWidth={2.25} aria-hidden="true" /></span>
              Share to an app
            </button>
          )}
          <button type="button" className={`share-btn${textOpen ? ' share-btn--on' : ''}`} aria-expanded={textOpen} onClick={() => setTextOpen((o) => !o)}>
            <span className="share-btn__icon"><MessageCircle size={20} strokeWidth={2.25} aria-hidden="true" /></span>
            Text friends
          </button>
          <a className="share-btn" href={mailtoHref(`Want to go? ${event.title}`, message)}>
            <span className="share-btn__icon"><Mail size={20} strokeWidth={2.25} aria-hidden="true" /></span>
            Email
          </a>
          <button type="button" className="share-btn" onClick={copy}>
            <span className="share-btn__icon">
              {copied ? <Check size={20} strokeWidth={2.5} aria-hidden="true" /> : <Copy size={20} strokeWidth={2.25} aria-hidden="true" />}
            </span>
            {copied ? 'Copied' : 'Copy caption'}
          </button>
        </div>

        {textOpen && <GroupText message={message} platform={platform} />}

        <p className="field-label">Post to social media</p>
        <div className="share-social">
          {socialTargets(message).map((s) => (
            <a key={s.id} className={`social social--${s.id}`} href={s.href} target="_blank" rel="noopener noreferrer" data-no-viewer="">
              {s.label}
            </a>
          ))}
          {PASTE_TARGETS.map((s) => (
            <a
              key={s.id}
              className={`social social--${s.id}`}
              href={appHref(s, platform)}
              data-web={s.href}
              data-no-viewer=""
              {...(platform === 'desktop' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              onClick={() => copyThenOpen(s)}
            >
              {s.label}
            </a>
          ))}
        </div>
        {fallback && (
          <p className="hint" role="status">
            {fallback.label} didn’t open?{' '}
            <a href={fallback.href} target="_blank" rel="noopener noreferrer">Open {fallback.label} on the web</a>
          </p>
        )}
        {pastedFor ? (
          <p className="hint hint--ok" role="status">
            <Check size={14} strokeWidth={3} aria-hidden="true" /> Message copied. In {pastedFor}, paste it into your post or caption.
          </p>
        ) : (
          <p className="hint">
            Opens the app if you have it. Instagram, TikTok, and Facebook copy your message first so you can paste it.
          </p>
        )}
        <p className="sr-only" role="status">{copied ? 'Message copied' : ''}</p>
      </section>
      <ReportProblem event={event} onHide={onNotForMe} />
    </div>
  )
}
