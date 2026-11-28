import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router-dom'
import { api, capMoney, money, type Agent, type OverviewData, type RequestSummary } from '../api'
import { AgentAvatar } from '../components/AgentAvatar'
import { InlineError } from '../components/Bits'
import { FreshnessButton, useFreshness } from '../components/freshness'
import { motionSet } from '../components/motion'
import { stateGroupHref } from '../components/state'
import {
  StatusMark,
  age,
  requestLabel,
  sourceLabel,
  when,
  whenFull,
} from '../components/request'

/**
 * The two caps a summary row needs: the order ceiling and the approval line.
 * The per-item cap stays on the agent's own page, where the full charter lives.
 */
function capsLine(agent: Agent): string {
  const parts: string[] = []
  if (agent.per_order_cap_cents !== null) {
    parts.push(`${capMoney(agent.per_order_cap_cents)} per order`)
  } else if (agent.per_unit_cap_cents !== null) {
    parts.push(`${capMoney(agent.per_unit_cap_cents)} per item`)
  }
  if (agent.approval_threshold_cents !== null)
    parts.push(`approval above ${capMoney(agent.approval_threshold_cents)}`)
  return parts.join(' · ')
}

/**
 * One request waiting on a person. Title and money lead; the agent that raised
 * it, its age and the way in are quiet.
 */
function NeedRow({
  request,
  agent,
  expired,
}: {
  request: RequestSummary
  agent?: Agent
  expired?: boolean
}) {
  return (
    <li>
      <Link className="ov-need" to={`/inbox/${request.id}`} title={request.title}>
        {agent ? (
          <AgentAvatar agent={agent} size={30} />
        ) : (
          <span className="ov-need-avatar" aria-hidden="true" />
        )}
        <span className="ov-need-main">
          <b>{request.title}</b>
          <span className="ov-need-agent">
            <span>
              {request.agent.name} · <span className="mono">{requestLabel(request.seq)}</span>
            </span>
            {expired ? <span className="ov-need-expired">Consent expired</span> : null}
          </span>
        </span>
        <span className="ov-need-amount">{money(request.total_cents, request.currency)}</span>
        <span className="ov-need-age" title={whenFull(request.created_at)}>
          {age(request.created_at)}
        </span>
        <span className="ov-need-open">Review</span>
      </Link>
    </li>
  )
}

/** One figure in the month strip: the label, the money, one line of context. */
function Kpi({
  label,
  value,
  note,
  tone,
  children,
}: {
  label: string
  value: string
  note?: string
  tone?: 'hold' | 'pos'
  children?: ReactNode
}) {
  return (
    <div className="ov-kpi">
      <dt>{label}</dt>
      <dd className={`ov-kpi-value${tone ? ` is-${tone}` : ''}`}>{value}</dd>
      {note ? <dd className="ov-kpi-note">{note}</dd> : null}
      {children}
    </div>
  )
}

/**
 * Overview: the month's money first, then what needs a decision, then the
 * latest activity and the agents that can spend. Every figure reads the same
 * store the Inbox and Analytics read.
 */
export function Overview() {
  const [agents, setAgents] = useState<Agent[] | null>(null)
  const [overview, setOverview] = useState<OverviewData | null>(null)
  const [recent, setRecent] = useState<RequestSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [overviewError, setOverviewError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)
  const { tick, markLoaded } = useFreshness()
  const reduce = useReducedMotion()
  const m = motionSet(reduce)

  useEffect(() => {
    let live = true
    setError(null)
    setOverviewError(null)
    api
      .agents()
      .then((list) => {
        if (live) setAgents(list)
      })
      .catch(() => {
        if (live) setError('The agent list did not load.')
      })
    api
      .overview()
      .then((data) => {
        if (!live) return
        setOverview(data)
        markLoaded()
      })
      .catch(() => {
        if (live) setOverviewError('The live figures did not load.')
      })
    api
      .requests('sort=newest&limit=6')
      .then((data) => {
        if (live) setRecent(data.requests.slice(0, 6))
      })
      .catch(() => {
        if (live) setRecent([])
      })
    return () => {
      live = false
    }
  }, [reloadTick, tick, markLoaded])

  const counts = overview?.counts
  const pending = overview?.pending ?? []
  const expired = overview?.expired ?? []
  const expiredCount = counts?.expired_consents ?? expired.length
  // A lapsed consent is still a request waiting on a person: it belongs in the
  // one group that needs a decision, not in a footnote below an empty panel.
  const needsRows = [
    ...pending.map((request) => ({ request, expired: false })),
    ...expired.map((request) => ({ request, expired: true })),
  ]
  const needsCount = (counts?.needs_you ?? 0) + expiredCount
  const action =
    needsCount > 0
      ? {
          to: stateGroupHref('needs'),
          label: `Review ${needsCount} request${needsCount === 1 ? '' : 's'}`,
        }
      : { to: stateGroupHref(''), label: 'Open inbox' }

  const byId = useMemo(() => {
    const map = new Map<string, Agent>()
    for (const agent of agents ?? []) map.set(agent.id, agent)
    return map
  }, [agents])

  const settled = counts?.settled_month_cents ?? 0
  const committed = counts?.committed_cents ?? 0
  // A lapsed consent still holds its money against the budget, but nobody can
  // approve it any more, so the pending figure shows only what can be signed.
  const lapsedCents = Math.min(committed, counts?.expired_cents ?? 0)
  const signable = committed - lapsedCents
  const signableCount = counts?.needs_you ?? 0
  const used = settled + committed
  const budget = overview?.budget_cents ?? 0
  const usedPct = budget > 0 ? Math.min(100, Math.round((used / budget) * 100)) : 0
  const settledPct = budget > 0 ? Math.min(100, (settled / budget) * 100) : 0
  const heldPct = budget > 0 ? Math.min(100 - settledPct, (committed / budget) * 100) : 0

  return (
    <motion.div className="screen overview" variants={m.stagger} initial="hidden" animate="show">
      <motion.header className="screen-head" variants={m.riseIn}>
        <div>
          <h1>Overview</h1>
          <p>Agent spend this month, and what is waiting for approval.</p>
        </div>
        <div className="head-tools">
          <FreshnessButton />
          <Link className="btn btn-primary" to={action.to}>
            {action.label}
          </Link>
        </div>
      </motion.header>

      {overviewError ? (
        <InlineError onRetry={() => setReloadTick((value) => value + 1)}>
          {overviewError}
        </InlineError>
      ) : null}

      <motion.section className="ov-month" variants={m.riseIn} aria-label="This month">
        <dl className="ov-kpis">
          <Kpi
            label="Pending approval"
            value={overview ? money(signable) : '—'}
            note={
              overview
                ? `${signableCount} request${signableCount === 1 ? '' : 's'} awaiting an approver${
                    expiredCount > 0
                      ? ` · ${money(lapsedCents)} more with ${expiredCount === 1 ? 'an expired consent' : `${expiredCount} expired consents`}`
                      : ''
                  }`
                : undefined
            }
            tone={signable > 0 ? 'hold' : undefined}
          />
          <Kpi
            label="Captured this month"
            value={overview ? money(settled) : '—'}
            note={overview ? 'Funds captured through PayPal' : undefined}
            tone={settled > 0 ? 'pos' : undefined}
          />
          <Kpi
            label="Budget remaining"
            value={overview ? money(overview.remaining_cents) : '—'}
            note={
              overview && budget > 0 ? `of ${money(budget)} · ${usedPct}% committed` : undefined
            }
          >
            {overview && budget > 0 ? (
              <dd
                className="ov-meter"
                role="img"
                aria-label={`${money(settled)} captured and ${money(committed)} pending of the ${money(budget)} monthly budget`}
              >
                <span className="ov-meter-pos" style={{ width: `${settledPct}%` }} />
                <span className="ov-meter-hold" style={{ width: `${heldPct}%` }} />
              </dd>
            ) : null}
          </Kpi>
        </dl>
      </motion.section>

      <motion.section className="ov-needs" variants={m.riseIn}>
        <header className="ov-panel-head">
          <h2>
            Awaiting approval
            {overview ? <span className="ov-count">{needsCount}</span> : null}
          </h2>
          <Link className="text-link" to={stateGroupHref('needs')}>
            View all
          </Link>
        </header>

        {!overview && !overviewError ? (
          <ul className="ov-needs-rows" aria-hidden="true">
            {[0, 1].map((i) => (
              <li className="ov-need ov-need-skel" key={i}>
                <span className="ov-need-avatar skel" />
                <span className="ov-need-main">
                  <span className="skel" style={{ width: '54%', height: 12 }} />
                  <span className="skel" style={{ width: '32%', height: 9 }} />
                </span>
                <span className="skel" style={{ width: 58, height: 11 }} />
              </li>
            ))}
          </ul>
        ) : null}

        {overview && needsRows.length ? (
          <ul className="ov-needs-rows">
            {needsRows.map(({ request, expired: lapsed }) => (
              <NeedRow
                key={request.id}
                request={request}
                agent={byId.get(request.agent.id)}
                expired={lapsed}
              />
            ))}
          </ul>
        ) : null}

        {overview && !needsRows.length ? (
          <p className="ov-needs-empty">
            Nothing is waiting. Carts inside every limit are captured automatically.
          </p>
        ) : null}
      </motion.section>

      <motion.section className="ov-recent" variants={m.riseIn}>
        <header className="ov-panel-head">
          <h2>Recent activity</h2>
          <Link className="text-link" to="/inbox">
            Open inbox
          </Link>
        </header>
        {recent === null ? (
          <div className="ov-recent-skel" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span className="skel" key={i} style={{ width: '100%', height: 14 }} />
            ))}
          </div>
        ) : recent.length ? (
          <table className="ov-recent-table">
            <thead>
              <tr>
                <th scope="col">Request</th>
                <th scope="col" className="ov-recent-agent">
                  Agent
                </th>
                <th scope="col">Status</th>
                <th scope="col" className="num">
                  Amount
                </th>
                <th scope="col" className="num ov-recent-when">
                  Created
                </th>
              </tr>
            </thead>
            <tbody>
              {recent.map((request) => (
                <tr key={request.id}>
                  <th scope="row">
                    <Link to={`/inbox/${request.id}`} className="ov-recent-link">
                      <b>{request.title}</b>
                      <span className="ov-recent-sub">
                        <span className="mono">{requestLabel(request.seq)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{sourceLabel(request.origin, request.routine_name)}</span>
                      </span>
                    </Link>
                  </th>
                  <td className="ov-recent-agent">{request.agent.name}</td>
                  <td>
                    <StatusMark status={request.status} />
                  </td>
                  <td className="num ov-recent-amount">
                    {request.total_cents ? money(request.total_cents, request.currency) : '—'}
                  </td>
                  <td className="num ov-recent-when">{when(request.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="ov-needs-empty">No requests yet.</p>
        )}
      </motion.section>

      <motion.section className="ov-agents" variants={m.riseIn}>
        <header className="ov-panel-head">
          <h2>Agents</h2>
          <Link className="text-link" to="/agents">
            Manage agents
          </Link>
        </header>

        {error ? (
          <InlineError onRetry={() => setReloadTick((value) => value + 1)}>{error}</InlineError>
        ) : null}

        {!agents && !error ? (
          <ul className="ov-agent-rows" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <li className="ov-agent" key={i}>
                <span className="ov-agent-skel skel" />
                <span className="skel" style={{ width: '24%', height: 11 }} />
                <span className="skel ov-agent-caps" style={{ width: '40%', height: 9 }} />
              </li>
            ))}
          </ul>
        ) : null}

        {agents ? (
          <ul className="ov-agent-rows">
            {agents.map((agent) => (
              <li key={agent.id}>
                <Link className="ov-agent" to={`/agents/${agent.id}`}>
                  <AgentAvatar agent={agent} size={28} />
                  <b className="ov-agent-name">{agent.name}</b>
                  <span className="ov-agent-caps">{capsLine(agent) || 'No caps set'}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </motion.section>
    </motion.div>
  )
}
