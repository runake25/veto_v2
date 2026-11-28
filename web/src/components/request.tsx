/**
 * One vocabulary for a request, shared by Inbox, Record and Overview: status words,
 * rule names, money and times. A fact lives here once and is rendered everywhere.
 */
import type { RequestStatus } from '../api'
import { State, type Tone } from './state'

export const STATUS: Record<
  RequestStatus,
  { label: string; tone: Tone; note: string }
> = {
  awaiting: {
    label: 'Pending approval',
    tone: 'wait',
    note: "The agent's policy held this cart for an approver.",
  },
  approved: {
    label: 'Approved',
    tone: 'wait',
    note: 'Approved; the capture is still outstanding.',
  },
  captured: {
    label: 'Captured',
    tone: 'pos',
    note: 'Funds captured through PayPal.',
  },
  blocked: {
    label: 'Blocked',
    tone: 'neg',
    note: "Blocked by the agent's policy before consent. No funds moved.",
  },
  vetoed: {
    label: 'Vetoed',
    tone: 'neg',
    note: 'Declined by an approver. No funds moved.',
  },
  voided: {
    label: 'Voided',
    tone: 'quiet',
    note: 'Voided before capture. No funds moved.',
  },
}

export const STATUS_ORDER: RequestStatus[] = [
  'awaiting',
  'approved',
  'captured',
  'blocked',
  'vetoed',
  'voided',
]

export const RULE_WORD: Record<string, string> = {
  catalogue: 'Catalogue match',
  category_allowlist: 'Category allowlist',
  vendor_allowlist: 'Merchant allowlist',
  monthly_cap: 'Monthly budget',
  per_order_cap: 'Per-order cap',
  per_unit_cap: 'Per-item cap',
  approval_threshold: 'Approval threshold',
}

export function ruleWord(rule: string): string {
  const raw = rule.replaceAll('_', ' ')
  return RULE_WORD[rule] ?? raw.charAt(0).toUpperCase() + raw.slice(1)
}

export const ORIGIN: Record<string, string> = {
  slack: 'Slack',
  web: 'Web',
  api: 'API key',
  web_sim: 'Dry run',
  seed: 'Seed',
}

export function originLabel(origin: string | null | undefined, channel?: string | null): string {
  if (channel) return channel
  if (!origin) return '—'
  return ORIGIN[origin] ?? origin
}

/**
 * Where a request came from. A standing job outranks the transport that carried
 * it: a routine run is a routine run even though the runner posts it over HTTP.
 */
export function sourceLabel(
  origin: string | null | undefined,
  routineName?: string | null,
): string {
  if (routineName) return 'Routine'
  return originLabel(origin)
}

export function requestLabel(seq: number): string {
  return `REQ-${seq}`
}

const dayShort = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short' })
const dayFull = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
const clock = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

/** "23 Oct · 14:12" — the one-line timestamp used in lists. */
export function when(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : null
  if (!date || Number.isNaN(date.getTime())) return '—'
  return `${dayShort.format(date)} · ${clock.format(date)}`
}

/** "23 Oct 2026 · 14:12" — the record's full stamp. */
export function whenFull(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : null
  if (!date || Number.isNaN(date.getTime())) return '—'
  return `${dayFull.format(date)} · ${clock.format(date)}`
}

/** "23 Oct" — for day axes. */
export function dayLabel(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return iso
  return dayShort.format(date)
}

/** A request's status: a quiet badge, the same four tones as every other state. */
export function StatusMark({ status, label }: { status: RequestStatus; label?: string }) {
  const meta = STATUS[status] ?? STATUS.voided
  return (
    <State tone={meta.tone} badge>
      {label ?? meta.label}
    </State>
  )
}

/** The severity flag the policy engine attaches to a rule. */
export function RuleFlag({ rule, severity }: { rule: string; severity: 'block' | 'review' }) {
  return (
    <span className={`rule-flag ${severity === 'block' ? 'is-neg' : 'is-wait'}`}>
      {ruleWord(rule)}
    </span>
  )
}

/** How long something has been waiting, in the shortest honest unit: "6h", "3d". */
export function age(iso: string | null | undefined): string {
  const then = iso ? new Date(iso).getTime() : Number.NaN
  if (Number.isNaN(then)) return '—'
  const minutes = Math.max(0, Math.round((Date.now() - then) / 60_000))
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d`
  return `${Math.round(days / 30)}mo`
}
