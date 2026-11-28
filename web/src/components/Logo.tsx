/**
 * The mark: a V that is also a tick.
 *
 * Read as a letter it is the V of Veto; read as a gesture it is a tick, which
 * means approval: the short arm on the left, the long one sweeping up to the
 * right. It is one filled path on an ink tile (no strokes, no runtime mask), so
 * it stays crisp from 16px to 512px.
 *
 * The tile is ink, not a colour. Money state owns green, red and amber, and the
 * mark must never be mistaken for one of them. On the dark rail the tile lifts
 * one step and carries a hairline so it still reads as an object.
 */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="logo-mark"
    >
      <rect
        x="0.5"
        y="0.5"
        width="23"
        height="23"
        rx="4.4"
        fill="var(--brand-tile)"
        stroke="var(--brand-edge)"
      />
      <path
        d="M4.59 8.38 L7.21 7.82 Q7.65 7.72 7.93 8.07 L10.87 11.80 Q11.30 12.35 11.71 11.78 L15.74 6.12 Q16.00 5.75 16.45 5.71 L20.00 5.42 L13.56 19.04 C12.85 20.62 10.05 20.62 9.32 19.04 L4.30 8.99 Q4.05 8.50 4.59 8.38 Z"
        fill="var(--brand-ink)"
      />
    </svg>
  )
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <Logo />
      <span>Veto</span>
    </span>
  )
}
