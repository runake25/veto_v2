import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { api, ApiError, money, type Me, type Reason, type RequestDetail, type RequestEvent } from '../api'
import { CopyValue } from '../components/Bits'
import { cartHash, remaining, useCountdown } from '../components/consent'
import { FreshnessButton, useFreshness } from '../components/freshness'
import { motionSet } from '../components/motion'
import {
  StatusMark,
  ruleWord,
  sourceLabel,
  requestLabel,
  when,
  whenFull,
} from '../components/request'
import { State, paymentMode, paymentStatus, type Tone } from '../components/state'

type Action = 'approve' | 'veto' | 'void'

/** The charter's own verdict, before any person acted on it. */
function policyOutcome(record: RequestDetail): { label: string; tone: Tone } {
  const severities = record.reasons.map((reason) => reason.severity)
  if (record.decision === 'block' || severities.includes('block')) {
    return { label: 'Blocked', tone: 'neg' }
  }
  if (record.decision === 'review' || severities.includes('review')) {
    return { label: 'Approval required', tone: 'wait' }
  }
  return { label: 'Within policy', tone: 'pos' }
}

function figure(cents: number | null | undefined): string {
  return cents === null || cents === undefined ? '—' : money(cents)
}

/**
 * The words a rule row still needs once Observed and Limit carry the figures.
 * A per-item cap names the item; a rule without figures (merchant, category,
 * catalogue) keeps its whole sentence; anything else is already said.
 */
function ruleSubject(reason: Reason): string | null {
  const figures = reason.observed_cents != null && reason.limit_cents != null
  if (!figures) return reason.message
  if (reason.rule === 'per_unit_cap') {
    const cut = reason.message.lastIndexOf(' is ')
    return cut > 0 ? reason.message.slice(0, cut) : null
  }
  return null
}

/** Every rule that fired, as a table a reviewer can scan: rule, observed, limit, result. */
function RuleTable({ record, showHints }: { record: RequestDetail; showHints: boolean }) {
  if (!record.reasons.length) {
    return (
      <p className="decision-clean">
        No rule fired. The cart is inside every cap and allowlist in this agent's policy.
      </p>
    )
  }
  return (
    <table className="decision-rules">
      <thead>
        <tr>
          <th scope="col">Rule</th>
          <th scope="col" className="num">
            Observed
          </th>
          <th scope="col" className="num">
            Limit
          </th>
          <th scope="col" className="num">
            Result
          </th>
        </tr>
      </thead>
      <tbody>
        {record.reasons.map((reason, index) => (
          <tr key={`${reason.rule}-${index}`}>
            <th scope="row" className="decision-rule">
              <span className="decision-rule-name">{ruleWord(reason.rule)}</span>
              {ruleSubject(reason) ? (
                <span className="decision-rule-message">{ruleSubject(reason)}</span>
              ) : null}
              {showHints && reason.unblock ? (
                <span className="decision-rule-hint">To pass: {reason.unblock}</span>
              ) : null}
            </th>
            <td className="num decision-figure" data-label="Observed">
              {figure(reason.observed_cents)}
            </td>
            <td className="num decision-figure" data-label="Limit">
              {figure(reason.limit_cents)}
            </td>
            <td className="num decision-result" data-label="Result">
              <State tone={reason.severity === 'block' ? 'neg' : 'wait'} badge>
                {reason.severity === 'block' ? 'Block' : 'Hold'}
              </State>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The last human step, as the trail recorded it. */
function actorEvent(record: RequestDetail): RequestEvent | undefined {
  return [...record.events]
    .reverse()
    .find((event) => event.kind === 'approve' || event.kind === 'veto' || event.kind === 'void')
}

function actorOf(record: RequestDetail): string | null {
  const event = actorEvent(record)
  if (!event || !event.detail) return null
  const who = (event.detail.replace(/^by /, '').split(' · ')[0] ?? '').trim()
  return who || null
}

function consentLapsed(record: RequestDetail): boolean {
  const expires = record.consent?.expires_at
  return Boolean(record.status === 'awaiting' && expires && new Date(expires) <= new Date())
}

function verdictHeadline(record: RequestDetail): string {
  const actor = actorOf(record)
  if (record.status === 'captured') {
    if (actor) return `Approved by ${actor}. Funds captured through PayPal.`
    return 'Within every limit. Captured automatically through PayPal.'
  }
  if (record.status === 'blocked') {
    return "Blocked by the agent's policy. No consent was issued and PayPal was never called."
  }
  if (record.status === 'vetoed') {
    return actor ? `Vetoed by ${actor}. No funds moved.` : 'Vetoed. No funds moved.'
  }
  if (record.status === 'voided') {
    return actor ? `Voided by ${actor}. Nothing was captured.` : 'Voided before capture.'
  }
  if (record.status === 'approved') return 'Approved. The capture is still outstanding.'
  if (consentLapsed(record)) return 'The consent expired before anyone approved it.'
  return 'Requires an approver before PayPal can capture.'
}

/** A document section: title on the left, one small fact on the right. */
function DocSection({
  title,
  note,
  children,
  className,
}: {
  title: string
  note?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`doc-section${className ? ` ${className}` : ''}`}>
      <header className="doc-section-head">
        <h2>{title}</h2>
        {note ? <span className="doc-note">{note}</span> : null}
      </header>
      {children}
    </section>
  )
}

interface SettleStep {
  key: string
  /** what the id names, for the copy control: "PayPal order", "consent" */
  object: string
  label: string
  id: string | null
  at: string | null
  done: boolean
}

/**
 * Settlement: the consent and the three PayPal objects as one chain. Right after
 * an approval the steps land one by one, each with the real id the server
 * returned — the reveal is the record itself, not a simulation.
 */
function SettlementSection({ record, reveal }: { record: RequestDetail; reveal: boolean }) {
  const reduce = useReducedMotion()
  const payment = record.payment
  const consent = record.consent
  const status = payment ? paymentStatus(payment.status) : null
  const mode = paymentMode(payment?.mode)

  if (!consent) {
    return (
      <DocSection title="Settlement" note="PayPal Orders v2">
        <p className="doc-none">
          No consent was issued, so PayPal was never called. No funds moved.
        </p>
      </DocSection>
    )
  }

  const signed = actorEvent(record)
  const steps: SettleStep[] = [
    {
      key: 'consent',
      object: 'consent',
      label: 'Consent signed',
      id: consent.id,
      at: consent.used_at ?? (signed?.kind === 'approve' ? signed.at : null),
      done: Boolean(consent.used_at || payment),
    },
    {
      key: 'order',
      object: 'PayPal order',
      label: 'Order created',
      id: payment?.order_id ?? null,
      at: payment?.created_at ?? null,
      done: Boolean(payment?.order_id),
    },
    {
      key: 'auth',
      object: 'PayPal authorization',
      label: 'Authorized',
      id: payment?.authorization_id ?? null,
      at: payment?.updated_at ?? null,
      done: Boolean(payment?.authorization_id),
    },
    {
      key: 'capture',
      object: 'PayPal capture',
      label: 'Captured',
      id: payment?.capture_id ?? null,
      at: payment?.updated_at ?? null,
      done: Boolean(payment?.capture_id),
    },
  ]
  const animate = reveal && !reduce
  const waiting = record.status === 'awaiting'

  return (
    <DocSection
      title="Settlement"
      note={
        <>
          <span className="paypal-word">PayPal</span> Orders v2 · {payment ? mode : 'not started'}
        </>
      }
      className="settlement"
    >
      <ol className="settle-steps" key={animate ? 'reveal' : 'still'}>
        {steps.map((step, index) => (
          <motion.li
            key={step.key}
            className={`settle-step${step.done ? ' is-done' : ''}`}
            initial={animate ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: animate ? 0.15 + index * 0.32 : 0,
              duration: 0.32,
              ease: [0.16, 1, 0.3, 1],
            }}
          >
            <span className="settle-node" aria-hidden="true">
              {step.done ? (
                <svg viewBox="0 0 12 12" width="10" height="10">
                  <path
                    d="M2.5 6.2 5 8.6l4.5-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : null}
            </span>
            <span className="settle-label">{step.label}</span>
            {step.id && step.done ? (
              <CopyValue value={step.id} label={`Copy the ${step.object} id`} />
            ) : (
              <span className="settle-missing">
                {step.key === 'consent' && waiting ? 'Awaiting approver' : 'Not created'}
              </span>
            )}
            {step.done && step.at ? <span className="settle-at">{when(step.at)}</span> : null}
          </motion.li>
        ))}
      </ol>
      <p className="doc-footnote">
        {status ? (
          <>
            PayPal status <b>{status.label}</b>.{' '}
          </>
        ) : null}
        Only the capture moves money. The consent nonce is the PayPal idempotency key, so a
        retried approval replays the order instead of charging twice.
      </p>
    </DocSection>
  )
}

/** The consent window in words, read from the record rather than assumed. */
function consentWindow(issued: string | null | undefined, expires: string | null | undefined): string {
  if (!issued || !expires) return 'Single use'
  const minutes = Math.round((new Date(expires).getTime() - new Date(issued).getTime()) / 60000)
  if (!Number.isFinite(minutes) || minutes <= 0) return 'Single use'
  if (minutes % 60 === 0 && minutes >= 120) return `Single use · ${minutes / 60}-hour window`
  return `Single use · ${minutes}-minute window`
}

/** sha256 in eight-character groups, the way a certificate prints a fingerprint. */
function grouped(hash: string): string {
  return hash.match(/.{1,8}/g)?.join(' ') ?? hash
}

type Verify =
  | { state: 'idle' }
  | { state: 'busy' }
  | { state: 'match' | 'mismatch'; hash: string }
  | { state: 'error' }

function ConsentSection({ record }: { record: RequestDetail }) {
  const consent = record.consent
  const left = useCountdown(consent && !consent.used_at ? consent.expires_at : null)
  const [verify, setVerify] = useState<Verify>({ state: 'idle' })

  useEffect(() => {
    setVerify({ state: 'idle' })
  }, [record.id, consent?.cart_hash])

  if (!consent) {
    return (
      <DocSection title="Consent">
        <p className="doc-none">
          No consent was issued. Without one, no PayPal order can exist for this cart.
        </p>
      </DocSection>
    )
  }

  const check = async () => {
    setVerify({ state: 'busy' })
    try {
      const hash = await cartHash(record)
      setVerify({ state: hash === consent.cart_hash ? 'match' : 'mismatch', hash })
    } catch {
      setVerify({ state: 'error' })
    }
  }

  const open = left !== null && left > 0 && !consent.used_at
  const used = consent.used_at
    ? whenFull(consent.used_at)
    : left !== null && left <= 0
      ? 'Expired, unused'
      : 'Not yet'

  return (
    <DocSection
      title="Consent"
      note={consentWindow(consent.issued_at, consent.expires_at)}
      className="consent-cert"
    >
      <div className="cert-hash">
        <span className="cert-label">Cart fingerprint · SHA-256</span>
        <CopyValue value={consent.cart_hash} label="Copy the cart hash">
          {grouped(consent.cart_hash)}
        </CopyValue>
        <div className="cert-verify">
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => void check()}
            disabled={verify.state === 'busy' || !record.lines.length}
          >
            {verify.state === 'busy' ? 'Verifying…' : 'Verify against this cart'}
          </button>
          <span className="cert-verify-result" role="status">
            {verify.state === 'match' ? (
              <State tone="pos" badge>
                Match · recomputed in your browser
              </State>
            ) : verify.state === 'mismatch' ? (
              <State tone="neg" badge>
                No match · the cart differs from what was signed
              </State>
            ) : verify.state === 'error' ? (
              <span className="cert-verify-note">This browser cannot compute SHA-256 here.</span>
            ) : (
              <span className="cert-verify-note">
                Rehashes this cart's lines. Any change to an item, quantity or price breaks the match.
              </span>
            )}
          </span>
        </div>
      </div>
      <dl className="cert-grid">
        <div>
          <dt>Issued</dt>
          <dd>{whenFull(consent.issued_at)}</dd>
        </div>
        <div>
          <dt>Expires</dt>
          <dd>
            {whenFull(consent.expires_at)}
            {open && left !== null ? (
              <span className="cert-countdown">in {remaining(left)}</span>
            ) : null}
          </dd>
        </div>
        <div>
          <dt>Used</dt>
          <dd>{used}</dd>
        </div>
      </dl>
    </DocSection>
  )
}

function TrailSection({ record }: { record: RequestDetail }) {
  return (
    <DocSection
      title="Audit trail"
      note={`${record.events.length} entries · append-only`}
      className="trail-section"
    >
      <ol className="doc-trail">
        {record.events.map((event) => (
          <li key={event.seq}>
            <span className="trail-seq mono">{String(event.seq).padStart(2, '0')}</span>
            <span className="trail-body">
              <span className="trail-label">{event.label}</span>
              {event.detail ? <span className="trail-detail">{event.detail}</span> : null}
            </span>
            <span className="trail-at">{when(event.at)}</span>
          </li>
        ))}
      </ol>
    </DocSection>
  )
}

/** A keystroke meant for the page, not for a field or a browser shortcut. */
function pageKey(event: KeyboardEvent): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return false
  const target = event.target as HTMLElement | null
  if (!target) return true
  const tag = target.tagName
  return !(tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable)
}

/**
 * Record: one request as a document — the amount and the policy decision first,
 * then the cart, the settlement chain, the consent certificate and the trail.
 */
export function Record({ me }: { me: Me }) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [record, setRecord] = useState<RequestDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [approveUrl, setApproveUrl] = useState<string | null>(null)
  const [flash, setFlash] = useState<string | null>(null)
  const [busy, setBusy] = useState<Action | null>(null)
  const [pendingAction, setPendingAction] = useState<Action | null>(null)
  const [reloadTick, setReloadTick] = useState(0)
  const [resending, setResending] = useState(false)
  const [revealSettle, setRevealSettle] = useState(false)
  const { tick, markLoaded } = useFreshness()
  const reduce = useReducedMotion()
  const m = motionSet(reduce)

  useEffect(() => {
    setRecord(null)
    setError(null)
    setRevealSettle(false)
    setFlash(null)
  }, [id])

  useEffect(() => {
    let live = true
    api
      .request(id)
      .then((data) => {
        if (!live) return
        setRecord(data)
        markLoaded()
      })
      .catch((err) => {
        if (!live) return
        setError(err instanceof ApiError ? err.message : 'That record could not be opened.')
      })
    return () => {
      live = false
    }
  }, [id, reloadTick, tick, markLoaded])

  const askAct = (action: Action) => {
    setActionError(null)
    setPendingAction(action)
  }

  const again = async () => {
    if (!record) return
    setResending(true)
    setActionError(null)
    try {
      const next = await api.createRequest(record.text, record.agent.id)
      navigate(`/inbox/${next.id}`)
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'The request was not sent again.')
    } finally {
      setResending(false)
    }
  }

  const act = async (action: Action) => {
    setPendingAction(null)
    setBusy(action)
    setActionError(null)
    setApproveUrl(null)
    setFlash(null)
    try {
      const next =
        action === 'approve'
          ? await api.decide(id, 'approve')
          : action === 'veto'
            ? await api.decide(id, 'veto')
            : await api.voidRequest(id)
      setRevealSettle(action === 'approve')
      setRecord(next)
      setFlash(
        action === 'approve'
          ? next.status === 'captured'
            ? 'Approved. Funds captured through PayPal.'
            : 'Approved.'
          : action === 'veto'
            ? 'Vetoed. No funds moved.'
            : 'Voided. Nothing was captured.',
      )
    } catch (err) {
      if (err instanceof ApiError) {
        setActionError(err.message)
        setApproveUrl(err.approveUrl ?? null)
      } else {
        setActionError('The action did not go through.')
      }
    } finally {
      setBusy(null)
    }
  }

  const canAct = me.user.role === 'admin' || me.user.role === 'approver'
  const expired = Boolean(record && consentLapsed(record))
  const awaiting = record?.status === 'awaiting'
  const approved = record?.status === 'approved'
  const canApprove = canAct && awaiting && !expired
  const canVeto = canAct && awaiting
  const canVoid = canAct && (awaiting || approved)
  const canResend = canAct && awaiting && expired
  const showActions = Boolean(awaiting || (approved && canAct))
  const outcome = record ? policyOutcome(record) : null

  // A approves, V vetoes, Enter confirms, Esc cancels — the confirm step still stands.
  useEffect(() => {
    if (!record || (!canApprove && !canVeto)) return
    const onKey = (event: KeyboardEvent) => {
      if (!pageKey(event) || busy !== null) return
      const key = event.key.toLowerCase()
      if (pendingAction) {
        if (key === 'escape') {
          event.preventDefault()
          setPendingAction(null)
        } else if (key === 'enter' && (event.target as HTMLElement | null)?.tagName !== 'BUTTON') {
          event.preventDefault()
          void act(pendingAction)
        }
        return
      }
      if (key === 'a' && canApprove) {
        event.preventDefault()
        askAct('approve')
      } else if (key === 'v' && canVeto) {
        event.preventDefault()
        askAct('veto')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record, canApprove, canVeto, pendingAction, busy])

  return (
    <motion.div className="screen record-doc" variants={m.stagger} initial="hidden" animate="show">
      <motion.div className="back-row" variants={m.riseIn}>
        <Link className="back-link" to="/inbox">
          ← Inbox
        </Link>
        <FreshnessButton />
      </motion.div>

      {error ? (
        <div className="empty record-error">
          <h1 className="display">Record not found</h1>
          <p className="empty-title">That record is not here.</p>
          <p className="empty-note">{error}</p>
          <div className="empty-actions">
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => {
                setError(null)
                setReloadTick((value) => value + 1)
              }}
            >
              Retry
            </button>
            <Link className="text-link" to="/inbox">
              Back to Inbox
            </Link>
          </div>
        </div>
      ) : null}

      {!record && !error ? (
        <div className="doc-skel" aria-hidden="true">
          <span className="skel" style={{ width: 170, height: 11 }} />
          <span className="skel" style={{ width: '46%', height: 30, marginTop: 12 }} />
          <span className="skel" style={{ width: '34%', height: 12, marginTop: 12 }} />
          <span className="skel" style={{ width: '100%', height: 160, marginTop: 24 }} />
          <span className="skel" style={{ width: '100%', height: 150, marginTop: 24 }} />
          <span className="skel" style={{ width: '100%', height: 140, marginTop: 24 }} />
        </div>
      ) : null}

      {record && outcome ? (
        <motion.article className="doc" variants={m.riseIn}>
          <header className="doc-head">
            <div className="doc-ident">
              <p className="doc-kicker">
                <CopyValue value={record.id} label="Copy the request id">
                  {requestLabel(record.seq)}
                </CopyValue>
                <span className="doc-dot" aria-hidden="true" />
                <span>{sourceLabel(record.origin, record.routine?.name)}</span>
                {record.channel ? (
                  <>
                    <span className="doc-dot" aria-hidden="true" />
                    <span className="mono">{record.channel}</span>
                  </>
                ) : null}
              </p>
              <h1 className="display doc-title">{record.title}</h1>
              <div className="doc-agent">
                <span className="doc-agent-name">{record.agent.name}</span>
                <span className="chip-quiet">{record.agent.tag}</span>
                <span className="doc-dot" aria-hidden="true" />
                <span className="doc-meta">
                  Requested by {record.requester ?? 'an agent'}
                  <span className="doc-dot" aria-hidden="true" />
                  <span>{whenFull(record.created_at)}</span>
                </span>
              </div>
              {record.text ? <p className="doc-ask">“{record.text}”</p> : null}
            </div>
            <div className="doc-amount">
              <span className="doc-total">
                {record.lines.length ? money(record.total_cents, record.currency) : 'No cart priced'}
              </span>
              <StatusMark status={record.status} label={expired ? 'Consent expired' : undefined} />
            </div>
          </header>

          {/* Wide screens: the decision and cart on the left, the money trail
              (settlement, consent) pinned beside them, so approving shows the
              four PayPal steps fill in without scrolling. Narrow screens read
              in one column: decision, cart, settlement, consent, trail. */}
          <div className="doc-body">
          <div className="doc-main">
          <section className={`decision is-${outcome.tone}`} aria-labelledby="decision-title">
            <header className="decision-head">
              <h2 id="decision-title" className="decision-kicker">
                Policy decision
              </h2>
              <State tone={outcome.tone} badge>
                {outcome.label}
              </State>
            </header>
            <p className="decision-title">{verdictHeadline(record)}</p>
            <RuleTable record={record} showHints={awaiting || approved || record.status === 'blocked'} />
            {record.status === 'captured' && record.reasons.length ? (
              <p className="decision-clean">
                Approved as an exception; no limit in the policy was changed.
              </p>
            ) : null}

            {showActions ? (
              <footer className="decision-actions">
                {pendingAction ? (
                  <div className="decision-confirm">
                    <p className="decision-confirm-copy">
                      {pendingAction === 'approve'
                        ? `Capture ${money(record.total_cents, record.currency)} from the company PayPal wallet? Funds move immediately.`
                        : pendingAction === 'veto'
                          ? 'Veto this request? The decision is written to the audit trail.'
                          : 'Void this request? It stays in the record.'}
                    </p>
                    <div className="decision-confirm-buttons">
                      <button
                        type="button"
                        className={`btn ${pendingAction === 'veto' ? 'btn-danger-solid' : 'btn-primary'}`}
                        onClick={() => void act(pendingAction)}
                        disabled={busy !== null}
                        autoFocus
                      >
                        {busy !== null
                          ? 'Working…'
                          : pendingAction === 'approve'
                            ? 'Confirm capture'
                            : pendingAction === 'veto'
                              ? 'Confirm veto'
                              : 'Confirm void'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-quiet"
                        onClick={() => setPendingAction(null)}
                        disabled={busy !== null}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="decision-buttons">
                      {canApprove ? (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => askAct('approve')}
                          disabled={busy !== null}
                        >
                          {busy === 'approve' ? 'Capturing…' : 'Approve & capture'}
                        </button>
                      ) : null}
                      {canResend ? (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => void again()}
                          disabled={busy !== null || resending}
                        >
                          {resending ? 'Sending…' : 'Send it again'}
                        </button>
                      ) : null}
                      {canVeto ? (
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => askAct('veto')}
                          disabled={busy !== null}
                        >
                          {busy === 'veto' ? 'Vetoing…' : 'Veto'}
                        </button>
                      ) : null}
                      {canVoid ? (
                        <button
                          type="button"
                          className="btn btn-quiet"
                          onClick={() => askAct('void')}
                          disabled={busy !== null}
                        >
                          {busy === 'void' ? 'Voiding…' : 'Void'}
                        </button>
                      ) : null}
                    </div>
                    {canApprove || canVeto ? (
                      <p className="decision-keys" aria-hidden="true">
                        {canApprove ? (
                          <>
                            <kbd>A</kbd> approve
                          </>
                        ) : null}
                        {canVeto ? (
                          <>
                            <kbd>V</kbd> veto
                          </>
                        ) : null}
                      </p>
                    ) : null}
                    {!canAct && awaiting ? (
                      <p className="decision-role">Only an approver or admin can approve this cart.</p>
                    ) : null}
                  </>
                )}
              </footer>
            ) : null}
          </section>

          {actionError ? (
            <p className="inline-error" role="alert">
              {actionError}{' '}
              {approveUrl ? (
                <a className="text-link" href={approveUrl} target="_blank" rel="noreferrer">
                  Connect the wallet
                </a>
              ) : null}
            </p>
          ) : null}
          {flash ? (
            <p className="record-flash" role="status">
              {flash}
            </p>
          ) : null}

          <DocSection
            title="Cart"
            note={`${record.lines.length} ${record.lines.length === 1 ? 'line' : 'lines'}`}
          >
            {record.lines.length ? (
              <div className="cart-lines">
                <div className="cart-head" aria-hidden="true">
                  <span>Item</span>
                  <span>Merchant</span>
                  <span className="num">Qty</span>
                  <span className="num">Unit</span>
                  <span className="num">Amount</span>
                </div>
                {record.lines.map((line, index) => (
                  <div className="cart-line" key={`${line.sku ?? line.title}-${index}`}>
                    <span className="cart-item">
                      <b>{line.title}</b>
                      <span className="cart-meta">
                        {line.category ?? 'Uncategorised'}
                        {line.brand ? ` · ${line.brand}` : ''}
                      </span>
                    </span>
                    <span className="cart-vendor">{line.vendor ?? 'Unknown'}</span>
                    <span className="cart-num cart-qty">
                      <span className="cart-label">Qty</span>
                      {line.qty}
                    </span>
                    <span className="cart-num cart-unit">
                      <span className="cart-label">Unit</span>
                      {money(line.unit_cents)}
                    </span>
                    <span className="cart-num cart-amount">
                      <span className="cart-label">Amount</span>
                      {money(line.line_cents)}
                    </span>
                  </div>
                ))}
                <div className="cart-total">
                  <span>Total</span>
                  <span>{money(record.total_cents, record.currency)}</span>
                </div>
              </div>
            ) : (
              <p className="doc-none">No cart was priced.</p>
            )}
          </DocSection>

          <TrailSection record={record} />
          </div>
          <aside className="doc-side" aria-label="Settlement and consent">
            <SettlementSection record={record} reveal={revealSettle} />
            <ConsentSection record={record} />
          </aside>
          </div>
        </motion.article>
      ) : null}
    </motion.div>
  )
}
