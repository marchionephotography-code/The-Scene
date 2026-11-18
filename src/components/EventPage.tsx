import { ArrowLeft } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

interface Props {
  /** The event's id: when it changes (e.g. a "More like this" pick) the page scrolls back to the top. */
  pageKey: string
  title: string
  onBack: () => void
  children: ReactNode
  footer?: ReactNode
}

/**
 * An event as its own full page, sliding in from the right, with Back at the
 * top left. Built on a modal <dialog> so focus stays on the page and outside
 * links can still open above it. Escape and the phone's back gesture both go back.
 */
export function EventPage({ pageKey, title, onBack, children, footer }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const d = ref.current
    const before = document.activeElement as HTMLElement | null
    if (d && !d.open) d.showModal()
    backRef.current?.focus()
    return () => {
      if (d?.open) d.close()
      before?.focus?.({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    body.current?.scrollTo({ top: 0 })
  }, [pageKey])

  return (
    <dialog
      ref={ref}
      className="epage"
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onBack() }}
    >
      <header className={`epage__bar${scrolled ? ' is-scrolled' : ''}`}>
        <button ref={backRef} type="button" className="epage__back" onClick={onBack}>
          <ArrowLeft size={20} strokeWidth={2.5} aria-hidden="true" /> Back
        </button>
        <p className="epage__title" aria-hidden={!scrolled}>{title}</p>
      </header>
      <div ref={body} className="epage__body" onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 140)}>
        <div className="epage__inner">{children}</div>
      </div>
      {footer && <footer className="epage__foot"><div className="epage__foot-inner">{footer}</div></footer>}
    </dialog>
  )
}
