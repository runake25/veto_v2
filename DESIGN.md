# Veto: design system

The console is an **app screen** for moving money. People work in it quickly, a few times a day, and it
should read like an instrument such as Stripe, Mercury or Modern Treasury, not like a magazine or a
consumer app. It follows app-screen rules, not landing-page rules: no hero, no icon cards, no
gradients, and no colour in the chrome. Every block shares one left edge and one right edge.

## The direction: clearing house

Calm, dense and exact. One typeface carries everything, numbers lead, and every state uses
the name a bank would give it.

A cool graphite desk holds a dark ink rail and a 48px top bar. The work sits on a white sheet
inset 8px from the window's right and bottom edges, with a 1px edge, 12px corners and no
shadow. Depth comes from a single tone step.

**The face.** **IBM Plex Sans 400/500/600** sets everything: titles, rows, controls, labels,
body and money (always tabular). **IBM Plex Mono** is reserved for machine identifiers, the
things the product uses to refer to an object: request ids (`REQ-1067`), agent serials, cart
hashes, PayPal order, authorization and capture ids, API key prefixes, env var names, channels
and URLs. Mono never sets a label, a cap, a date or a count. There is no serif. `.display` is a
sans title utility that `--display` keeps for compatibility.

**Signature elements.**

- **The status badge** (`components/state.tsx`): a 6px dot and one word in a 4px-radius
  tinted chip (`<State badge>`) for request status in tables and the record header. Without
  `badge` it is the quiet dot-and-word mark used for agent, job, run and integration state.
  There are four tones: green captured or active, amber pending, red refused, grey voided or
  paused. One component renders every status, so a colour can never mean two things.
- **The policy decision** on a record is a white card with a 3px top rule in the outcome's
  tone. It has a `POLICY DECISION` kicker, the outcome badge, one procedural sentence, and a
  real table of **Rule · Observed · Limit · Result**, with a "To pass:" hint under each rule.
  A footer bar holds exactly the actions the state allows, with keyboard hints.
- **The settlement chain**: four steps, **Consent signed → Order created → Authorized →
  Captured**, each with the real PayPal object id beneath it. The steps reveal in sequence
  right after an approval. The header says `PayPal Orders v2 · sandbox`, with "PayPal"
  in PayPal blue (`#003087`), which is the only place a third-party colour appears.
- **The consent certificate**: a bordered block with an inset double hairline. It shows the
  SHA-256 cart hash grouped in 8-character blocks, **Verify against this cart** (the browser
  recomputes the hash from the visible lines with WebCrypto, mirroring
  `veto/requests.py:cart_hash`), a live expiry countdown, and an issued / expires / used grid.
- **The agent mark** (`components/AgentAvatar.tsx`): a dark tile, a two-letter sans 600
  monogram, a 4×4 dot grid hashed from the serial, and a 7px four-tone state ring.

## Tokens

```
ground #e9ebee   surface #ffffff   wash #f7f8fa   raised #eef0f3   active #e2e6ea
border #d8dde2   rule #e7eaed      control #b6bec6   sheet-edge #ccd3da
text #0e141b     muted #4e5761     faint #68717c
accent #1b3f63   accent-soft #e2e9f1   accent-ink #12304d
positive #0f6b43 (captured)  negative #a01f24 (refused)  hold #8a5a09 (pending)
rail #0f1822  rail-ink #b3bdca  rail-active #1d2c3b  rail-line #233140  rail-mark #8fb4d6
brand-tile #0f1822  brand-ink #ffffff  brand-word #0e141b  (rail: tile #1d2c3b, edge #34475b)
radius: card 6, control 4, badge 4, sheet 12   sheet inset 8   sidebar 228   topbar 48
```

**The mark** is a V that is also a tick: a short left arm and a long right arm, drawn as one
filled white path on an ink tile. It has no face and no eyes, and the tile is ink rather than
a colour, because money state owns green, red and amber. On the dark rail the tile lifts one
step and takes a hairline. The lockup is the mark plus **"Veto"** in Plex Sans 600.
`components/Logo.tsx` holds the drawing. `web/public/veto-app-icon.svg` and `.png` carry the
tile, and `veto-mark.svg` is the ink monochrome cut for docs.

**Colour budget.** Colour covers under 3% of the screen. Navy carries links, focus and the
single-series chart, and is never a surface. Categorical charts use a six-hue deep palette
(navy `#1b3f63`, teal `#1f6f6a`, plum `#704a6e`, ochre `#8a6a1f`, rust `#8c3b2e`, slate
`#6b7280`) and never reuse the money-state colours. Green means money moved, red means money
was refused, and amber means money is pending approval. None of the three is ever used as
decoration. The only filled primary button is near-black.

## Type

| Size | Use |
|---|---|
| 26 | Page title (sans 600, -0.022em) |
| 28 | Record title |
| 28 | Overview figures |
| 36–40 | Record amount |
| 17 | Agent plate name |
| 16 | Settings section title |
| 15 | Card title |
| 13.5 | Primary row content and subtitles |
| 12–13 | Secondary text and meta |
| 11 | Uppercase table headers (0.06em tracking) |

Tracked capitals appear only in table headers (and the stacked-table labels that replace
them on a phone) and the `POLICY DECISION` kicker. Every other label, including figure
captions, sidebar groups and form labels, is sentence case at 12px or larger. A figure is always at least as large as its label, money
is right-aligned and tabular, and each page has exactly one `h1`.

## Vocabulary

Request status: **Pending approval · Approved · Captured · Vetoed · Blocked · Voided**.
Inbox groups: **Pending · All · Captured · Refused (blocked + vetoed) · Voided**. Policy
outcomes: **Within policy · Approval required · Blocked**. Rules are title case: Approval
threshold, Per-order cap, Per-item cap, Monthly budget, Category allowlist, Merchant
allowlist, Catalogue match. The record actions are **Approve & capture · Veto · Void**.

"Veto" and "Vetoed" stay on purpose, because the product is named for the act. Everywhere
else the copy is procedural. Avoid "signature", "needs you", "settled", "stopped", "the
door" and literary taglines. Links say what they do ("Manage agents", "Back to Inbox"), with
no trailing arrows and no lowercase.

## Screens (seven, one store)

- **Sign in.** **Open the demo workspace** is the primary button and comes first, followed by
  one line on what the demo contains and a disclosure with the demo credentials. Email
  sign-in is the secondary path below it.
- **Overview.** A KPI strip (Pending approval · Captured this month · Budget remaining with
  a split meter). Pending approval counts only requests that can still be signed; money held
  by an expired consent is named in its note (`expired_cents`), so the strip still adds up
  to the budget. Then comes **Awaiting approval** with a count (expired consents are marked
  inside it), then **Recent activity** (the inbox's six newest requests as a table with
  status badges), then the agents as link rows. Every figure reads the same store the Inbox
  and Analytics read.
- **Inbox.** The only request list. It has the five groups above, then search, agent, day
  range and order. Columns are Request · Amount · Agent · Source · Status · Created, with
  sortable headers and `aria-sort` only on the active column. The footer reconciles count
  and money.
- **Record.** One request as a document, in this order:
  1. Identity: a mono id, the sans title, the agent, the amount and a status badge.
  2. Policy decision.
  3. Cart, with a Total row.
  4. Settlement chain.
  5. Consent certificate.
  6. Audit trail.

  At ≥1180px the record has two columns. The decision, cart and trail run on the left,
  and the settlement chain and consent certificate are pinned in a 340px column on the
  right. Approving therefore shows the four PayPal steps fill in beside the button,
  without a scroll. The settlement chain and the certificate fold by container width
  (`@container settle` / `cert`), so the side column and a phone share one set of rules.

  Keyboard: `A` approves, `V` vetoes, `Enter` confirms and `Esc` cancels. Every decision
  still passes through the confirm step.
- **Agents.** One plate per agent, with its policy figures (Monthly · Per order · Per item ·
  Approval above), job and scope. The whole plate is the link, with no trailing arrow.
- **Analytics.** The lead figure is **Captured**, over Pending approval · Blocked or vetoed ·
  Requests. Captured by day appears as navy bars, then breakdowns by agent, rule, merchant and
  category.
- **Integrations.** **MONEY** is the PayPal wallet: state, mode and the Orders v2 authorize
  then capture flow. **ACCESS** covers agent API keys and Slack.
- **Settings.** Account · Workspace · Security · Environment. Each card saves itself.

## Components

- **Status badge / mark.** See the signature elements above. A request status is always a
  badge; other states are the quiet mark.
- **Tables** are real `<table>` elements with 11px uppercase headers, 1px row rules,
  right-aligned tabular money and one status per row. At ≤700px the policy table stacks each
  rule into labelled lines (`data-label`), the settlement chain goes vertical, and the
  Overview's recent table drops the agent and created columns.
- **Buttons.** Primary is near-black, secondary is a hairline, danger is a red outline
  (`.btn-danger`, solid on confirm), and quiet is text only. Every `.btn` has hover,
  focus-visible, disabled and press feedback. Copy controls are small sans chips.
- **Empty state.** One title and one line, never an illustration.

**Copy rule.** A page subtitle is at most 12 words in one clause and states what the page is
for. There is no product philosophy in the UI.

## Rules this build enforces

- Every block shares one left edge and one right edge.
- No shadow at rest, no gradient, no icon in a tinted box, no zebra striping, and no
  left-aligned numbers.
- A number is never duplicated. The Overview count and the Inbox total come from the same
  query, Analytics reconciles with both, and a record's total is the sum of its lines.
- Nothing scrolls sideways at 390px.
- Everything shown is honest. The settlement ids and the consent hash are the stored objects,
  and the Verify button recomputes the hash rather than asserting it.

## Motion

1. **The press answers.** Controls sink 0.5–1px and return.
2. **Screens arrive in place.** There is no entrance animation on navigation
   (`motionSet` returns still variants). The console spends its one orchestrated moment
   on settlement.
3. **Settlement reveals once.** Right after an approval, the four settlement steps fill in
   sequence (0.32s apart). On any later visit they render already complete.

`prefers-reduced-motion: reduce` replaces every animation with its end state. All motion uses
transform and opacity; layout is never animated.
