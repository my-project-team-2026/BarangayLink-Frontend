import { useEffect, useRef, type ReactNode } from 'react'
import { AlertCircle, CheckCircle2, FileText, X } from 'lucide-react'

export type Notice = { kind: 'success' | 'error' | 'info'; text: string }

export function initials(name: string) {
  return name.split(/[\s.@_-]+/).filter(Boolean).slice(0, 2).map(s => s[0].toUpperCase()).join('') || 'BL'
}
export function ageFromBirthdate(birthdate: string) {
  const d = new Date(birthdate)
  if (Number.isNaN(d.getTime())) return '—' as unknown as number
  const now = new Date()
  let a = now.getFullYear() - d.getFullYear()
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a--
  return a
}
export function formatDate(value?: string) {
  if (!value) return '—'
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}
export function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><div className="empty-icon"><FileText size={22} /></div><b>{title}</b><p>{text}</p></div>
}
export function PageHeading({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle: string; action?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1><p>{subtitle}</p></div>{action && <div className="heading-action">{action}</div>}</div>
}
export function NoticeBox({ notice, onDismiss }: { notice: Notice | null; onDismiss: () => void }) {
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(onDismiss, notice.kind === 'error' ? 5000 : 3000)
    return () => window.clearTimeout(timer)
  }, [notice, onDismiss])

  if (!notice) return null
  return <div className={`notice ${notice.kind}`}><span>{notice.kind === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}</span><div>{notice.text}</div><button onClick={onDismiss} aria-label="Dismiss"><X size={16} /></button></div>
}
export const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback)

// ---- Shared modal -------------------------------------------------------
// One implementation for every dialog: Esc closes only the top-most modal, the
// dialog is announced to screen readers (role="dialog" + aria-modal), focus moves
// into the dialog and returns to the opener, and form dialogs can opt out of
// closing on an outside click so typed data is not discarded by accident.
const modalStack: symbol[] = []

export function Modal({ onClose, className = 'detail-modal', label, dismissOnBackdrop = true, children }: {
  onClose: () => void
  className?: string
  label: string
  dismissOnBackdrop?: boolean
  children: ReactNode
}) {
  const dialogRef = useRef<HTMLElement>(null)
  const closeRef = useRef(onClose)
  const pressedBackdrop = useRef(false)
  closeRef.current = onClose

  useEffect(() => {
    const id = Symbol('modal')
    modalStack.push(id)
    const opener = document.activeElement as HTMLElement | null
    const dialog = dialogRef.current
    if (dialog && !dialog.contains(document.activeElement)) dialog.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && modalStack[modalStack.length - 1] === id) {
        e.stopPropagation()
        closeRef.current()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      const i = modalStack.indexOf(id)
      if (i >= 0) modalStack.splice(i, 1)
      opener?.focus?.()
    }
  }, [])

  return (
    <div
      className="modal-backdrop"
      onMouseDown={e => { pressedBackdrop.current = e.target === e.currentTarget }}
      onClick={e => {
        if (dismissOnBackdrop && pressedBackdrop.current && e.target === e.currentTarget) closeRef.current()
        pressedBackdrop.current = false
      }}
    >
      <section ref={dialogRef} className={className} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} style={{ outline: 'none' }}>
        {children}
      </section>
    </div>
  )
}

/** "juan DELA cruz" -> "Juan Dela Cruz"; keeps O'Brien / Anak-Pawis style words and accented letters intact. */
export function titleCase(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
    .replace(/(^|[\s\-.,/(])(\p{L})/gu, (_m, pre: string, ch: string) => pre + ch.toUpperCase())
    .replace(/(^|\s)(\p{L})(['\u2019])(\p{L})/gu, (_m, pre: string, a: string, q: string, b: string) => pre + a + q + b.toUpperCase())
}
/** "purok1", "PUROK  1", "zone-3" -> "Purok 1" / "Zone 3"; any other zone name is capitalized word by word. */
export function normalizePurok(value: string) {
  const t = value.trim().replace(/\s+/g, ' ')
  const m = t.match(/^(purok|zone)\s*[-.#]?\s*0*(\d+)$/i)
  return m ? `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${m[2]}` : titleCase(t)
}
/** Default format applied to a resident form field when the user leaves it and when the form is saved. */
export function formatField(key: string, value: string) {
  if (key === 'purok_zone') return normalizePurok(value)
  if (key === 'suffix') return value.trim().toUpperCase()
  if (key === 'contact_number') { const c = normalizeContact(value); return c.ok ? c.value : value.trim() }
  if (['first_name', 'middle_name', 'last_name', 'address_line'].includes(key)) return titleCase(value)
  return value
}

/** Keeps only characters a phone number can contain, so letters cannot be typed. */
export function sanitizeContactInput(value: string) {
  return value.replace(/[^\d+\s\-()]/g, '').slice(0, 20)
}
/** Philippine mobile numbers: 09171234567, +639171234567 or 639171234567 -> "09171234567". Empty is allowed. */
export function normalizeContact(value: string): { ok: boolean; value: string } {
  const raw = value.trim()
  if (!raw) return { ok: true, value: '' }
  if (/[^\d+\s\-()]/.test(raw)) return { ok: false, value: raw }
  const digits = raw.replace(/[\s\-()]/g, '').replace(/^\+/, '')
  if (/\+/.test(digits)) return { ok: false, value: raw }
  const m = digits.match(/^(?:63|0)(9\d{9})$/)
  return m ? { ok: true, value: '0' + m[1] } : { ok: false, value: raw }
}
export const CONTACT_ERROR = 'Contact number must be a valid mobile number, for example 09171234567 or +639171234567.'
