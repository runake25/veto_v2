/**
 * Consent helpers for the record: recompute the cart hash in the browser, and
 * count a consent window down.
 *
 * `cartHash` mirrors `veto/requests.py:cart_hash` byte for byte:
 *   json.dumps({"agent", "currency", "lines": [[sku|title, qty, unit, line]],
 *               "total_cents"}, sort_keys=True, separators=(",", ":"))
 * Python's default `ensure_ascii=True` escapes everything outside printable
 * ASCII as \uXXXX, so the browser string is escaped the same way before hashing.
 */
import { useEffect, useState } from 'react'
import type { RequestDetail } from '../api'

/** Python's ensure_ascii: every UTF-16 unit outside ' '..'~' becomes \uXXXX. */
function pythonAscii(json: string): string {
  return json.replace(/[\u007f-￿]/g, (unit) => {
    return `\\u${unit.charCodeAt(0).toString(16).padStart(4, '0')}`
  })
}

/** The canonical cart a human consents to, exactly as the server serialises it. */
export function canonicalCart(record: RequestDetail): string {
  // keys in sorted order — JSON.stringify keeps insertion order
  const payload = {
    agent: record.agent.id,
    currency: record.currency,
    lines: record.lines.map((line) => [
      line.sku || line.title || '',
      Math.trunc(Number(line.qty) || 1),
      Math.trunc(Number(line.unit_cents) || 0),
      Math.trunc(Number(line.line_cents) || 0),
    ]),
    total_cents: Math.trunc(Number(record.total_cents) || 0),
  }
  return pythonAscii(JSON.stringify(payload))
}

export async function cartHash(record: RequestDetail): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalCart(record))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** "11h 42m", "4m 05s", "38s" — the shortest exact unit for a remaining window. */
export function remaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, '0')}m`
  if (minutes > 0) return `${minutes}m ${String(seconds).padStart(2, '0')}s`
  return `${seconds}s`
}

/** Milliseconds left until `iso`, re-read every second while the window is open. */
export function useCountdown(iso: string | null | undefined): number | null {
  const target = iso ? new Date(iso).getTime() : Number.NaN
  const [now, setNow] = useState(() => Date.now())
  const open = Number.isFinite(target) && target > now
  useEffect(() => {
    if (!open) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [open])
  if (!Number.isFinite(target)) return null
  return target - now
}
