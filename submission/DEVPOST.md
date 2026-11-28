# Devpost submission: paste-ready text

Each section below matches a field on the Devpost form. Paste the text **between the
horizontal rules**. Devpost's editor renders headings, bold, lists, links and code, but not
tables or diagrams, so the pasted text avoids both. Every claim can be checked in the live demo
or the repo.

---

## 1. Elevator pitch (165 of 200 characters)

---

Give AI agents a budget, not the wallet. Veto checks every cart against policy, asks a person when it crosses a line, and lets PayPal capture only what was approved.

---

## 2. Project story ("About the project")

---

## Inspiration

AI agents can already find and buy things. Checkout, though, assumes a person is at the
payment step, and an unattended agent doesn't have one. A company that hands an agent its
PayPal account lets money move without anyone agreeing to what was bought, from which
merchant, at what price, or against which budget.

Caps and allowlists help, until one cart crosses a line. At that point a company doesn't need
a log entry after the charge. It needs a person's approval, **bound to that exact cart**, before
any money moves. We built the layer that sits there.

## What it does

Veto is the approval layer between AI agents and a company PayPal account.

1. **An agent proposes a purchase** in one sentence, from Slack (`/veto 2 packs of bamboo toilet paper`), through an API key, or from a scheduled standing job.
2. **AI reads it, code prices it.** DeepSeek works out *what* and *how many* and routes the request to the right agent. Channel3 finds real offers from real merchants and prices every line.
3. **The agent's policy decides.** Plain code checks the cart against a monthly budget, per-order and per-item caps, merchant and category allowlists, and an approval threshold. Every rule that fires is stored with what it saw and where the line is.
4. **A person approves when a rule asks.** The approval is a single-use consent that holds a **SHA-256 fingerprint of the exact cart**. Press *Verify against this cart* and your browser recomputes the hash itself.
5. **PayPal captures only against that approval.** Approving runs PayPal Orders v2: consent signed, order created, authorized, captured. Each real sandbox id lands on the record as it happens.
6. **A refusal is a receipt too.** A blocked cart shows the failing rule and its numbers, and proves that no consent and no PayPal object was ever created.

Each agent is its own spending identity with its own budget, scope, standing jobs and order
history. Analytics counts only captured money as spend, and it reads the same rows as the
inbox, so the numbers reconcile.

## How we built it

- **PayPal (sandbox):** OAuth 2.0 client credentials, **Vault v3** to save a PayPal wallet once, and **Orders v2 with `intent: AUTHORIZE`** charged against that vaulted wallet as a merchant-initiated payment. Then **Payments v2** captures the authorization. The consent's nonce becomes the `PayPal-Request-Id`, so a retried approval replays the same order instead of charging twice.
- **DeepSeek** (`deepseek-flash`, JSON mode, temperature 0) handles three narrow jobs: extracting line items, routing a request to an agent, and picking which catalogue offer *is* the requested product. Each has a deterministic fallback, and the model never sets a price, a limit or a payee.
- **Channel3** is the catalogue. Each cart line is searched in parallel across merchants, and the results stream into the console as items resolve.
- **Backend:** one Python standard-library HTTP server with SQLite and an append-only audit trail. It serves the JSON API, signed Slack commands, a server-sent-events feed for the live board, and a scheduler for standing jobs.
- **Console:** React 19 + TypeScript + Vite. It has a live board, keyboard approvals (`A` / `V`), in-browser consent verification with WebCrypto, and a layout that works down to 390px.
- **Slack:** six signed slash commands, plus Approve and Veto buttons that write the same store as the console.
- **Render:** the demo runs on the free Docker plan from one `render.yaml`. Its disk is wiped on every restart, so on a cold start the server rebuilds a month of history *through its own public API*: real Channel3 prices, real policy checks, real sandbox captures.
- **362 automated tests**, plus read-only HTTP check suites that compare every number a screen shows against the database.

## Challenges we ran into

- **A vaulted PayPal wallet behaves differently.** For a merchant-initiated payment against a saved wallet, PayPal can return the order already authorized. Settlement reads what came back and only calls authorize when it's needed, so no step is skipped and none is repeated.
- **Making a retry safe.** Approvals can be double-clicked, retried from Slack, or interrupted mid-flight. Each PayPal call gets an idempotency key derived from the single-use consent, so the same approval can never produce a second charge.
- **Keeping the model honest about products.** A catalogue search for "coffee" also returns coffee pots, and "Pringles" returns T-shirts. The offer picker has strict rules ("a related object is not the product") and reads Channel3's own category data before choosing. When nothing matches, the request says so instead of buying the nearest thing.
- **Proving the consent in the browser.** The browser's hash has to match the server's byte for byte, so the console rebuilds the exact canonical JSON the Python side signs.
- **A free host that forgets everything.** The demo had to look lived-in after every restart without fake data. So it replays its history through the same pipeline a real agent uses, and keeps one cart waiting so every visitor has something to approve.

## Accomplishments that we're proud of

- **Money moves only on approval, and you can see it.** Approve a cart and watch consent, order, authorization and capture arrive with real PayPal sandbox ids.
- **A consent you can check yourself.** The approval is a fingerprint of the cart, and the browser verifies it on screen.
- **Refusals are first-class records.** Every "no" has a reason, numbers and proof that nothing was charged.
- **It's live and finished.** One click opens a shared demo workspace with a cart waiting, so a judge can approve a real sandbox payment in under a minute.

## What we learned

- **Keep AI at the edges of a payment, and keep the money path deterministic.** The model is good at reading what someone wants. Prices, limits and payees belong to code that can be tested.
- **Authorize-then-capture is the right primitive for agents.** It separates "this cart is allowed" from "money moved", and gives a clean point for a person to step in.
- **A refusal is product, not an error.** Treating a blocked cart as a record with reasons made the whole system easier to trust and to audit.

## What's next for Veto

- Refunds and partial captures, so a person can correct a purchase after the fact.
- More than one approver, with approval chains above set amounts.
- Production PayPal credentials and per-workspace wallets.
- Accounting export (CSV, then QuickBooks and Xero).
- An MCP server, so any agent framework can propose a cart to Veto as a tool call.

## Built with

PayPal Orders v2 · PayPal Payments v2 · PayPal Vault v3 (sandbox) · DeepSeek · Channel3 · Slack ·
Render · Python · SQLite · React · TypeScript · Vite

**Built with AI assistance:** Claude Code helped write code and documentation. Product and
design decisions, and the final review, are ours.

---

## 3. Project media (image gallery)

Upload `00-thumbnail-cover.png` as the **thumbnail**, then the eleven slides in order. Each slide
already carries its title on the image, so the description below adds what the title leaves
out. Paste it into the caption field if the gallery offers one.

| File | Caption |
|---|---|
| `00-thumbnail-cover.png` | **Consent, not checkout.** Veto is the approval layer between AI agents and a company PayPal account. |
| `01-overview.png` | **The console.** What's pending approval, what's been captured this month against the budget, and the latest activity in one view. |
| `02-pipeline.png` | **A sentence becomes a cart.** DeepSeek reads the request, Channel3 prices a real offer, and the agent's policy decides, all streamed live. |
| `03-record-awaiting.png` | **Waiting for a person.** Each rule shows what it saw and its limit; no PayPal object exists until someone approves. |
| `04-record-paypal.png` | **Approval moves the money.** Consent, order, authorization and capture, each with its real PayPal sandbox id. |
| `05-record-blocked.png` | **A refusal is a receipt.** The failing rule and its numbers, with no consent and no PayPal order created. |
| `06-inbox.png` | **Every request, in every state.** Pending, captured, refused and voided, from the web, an API key, Slack or a standing job. |
| `07-agents.png` | **Spending authority belongs to an agent.** Each one has its own budget, caps and merchant scope, enforced in code. |
| `08-agent-jobs.png` | **Standing jobs.** Scheduled reorders run inside a monthly envelope, under the same rules, with a pause that stops the spend. |
| `09-analytics.png` | **Only captured money is spend.** Pending, blocked and vetoed amounts sit beside it, by agent, category and day. |
| `10-integrations.png` | **One PayPal account out, every channel in.** The sandbox wallet, agent API keys and signed Slack commands. |
| `11-mobile.png` | **The same console on a phone.** At 390px the rows fold and nothing scrolls sideways. |

---

## 4. How the project meets the technology requirement

---

Veto integrates the **PayPal developer platform in the sandbox** as its only money rail, and
uses **DeepSeek** as its AI model. PayPal moves the money; DeepSeek understands the request;
plain code in between decides whether money may move at all.

**PayPal tools (all sandbox)**

- **OAuth 2.0 (`/v1/oauth2/token`).** Client-credentials access tokens, cached and refreshed automatically on a 401.
- **Vault v3: setup tokens and payment tokens (`/v3/vault/setup-tokens`, `/v3/vault/payment-tokens`).** The company connects its PayPal wallet once on the Integrations page. Veto stores the resulting vault id, so later purchases can be charged with no buyer at the keyboard.
- **Orders v2: create order with `intent: AUTHORIZE` (`/v2/checkout/orders`).** Runs only after a cart is approved, either automatically under the threshold or by a person above it. The order charges the vaulted wallet as a merchant-initiated stored-credential payment. If PayPal returns the order without an authorization, Veto calls `/v2/checkout/orders/{id}/authorize`.
- **Payments v2: capture authorization (`/v2/payments/authorizations/{id}/capture`).** Takes the held funds. Only a completed capture counts as spend anywhere in Veto.
- **`PayPal-Request-Id` idempotency.** Every money-moving call carries a key derived from the single-use consent nonce. A retried or double-clicked approval returns the same order instead of charging twice.

Every order, authorization and capture id is stored on the request and shown on its record as
it arrives. A blocked or vetoed request never reaches PayPal, and its record shows that no
PayPal object exists.

**AI tool: DeepSeek (`deepseek-flash` via the DeepSeek API, JSON mode, temperature 0)**

- **Extraction.** Turns a free-text request ("2 anti-fatigue standing mats for the studio") into structured line items: product, type, brand, quantity.
- **Routing.** When a request doesn't name an agent, it picks the agent whose scope fits and gives a reason and a confidence. That decision goes on the audit trail.
- **Offer choice.** From the Channel3 offers for each line, it picks the one that *is* the requested product, or none, using Channel3's category data. It won't buy a coffee pot for "coffee".

**Guardrails.** Each AI step has a deterministic fallback. The model can only choose among
real Channel3 offers and existing agents. Prices, totals, limits and payees come from code,
never from the model.

**Supporting services:** Channel3 (product catalogue and prices), Slack (signed commands and
approval buttons), Render (hosting).

---

## 5. Testing instructions and credentials

---

**Live demo:** https://veto-bracken-field.onrender.com (PayPal sandbox only; nothing is really charged)

**Fastest way in:** open the link and press **Open the demo workspace**. No sign-up is needed.
If the free instance was asleep, the first load takes about a minute while it rebuilds its
history.

**Credentials (password for both: `veto-demo-2026`)**

- Approver: `caroline@brackenfield.demo`. Can approve, veto and void.
- Admin: `ops@brackenfield.demo`. Only needed to mint API keys or change settings.

**Slack:** join the demo workspace at https://join.slack.com/t/vetollc/shared_invite/zt-4drdephaf-2GOX~63llMwFmLJPM7XFRQ, then try `/veto-help` or `/veto 2 packs of bamboo toilet paper`.

**Five-minute path**

1. **Overview:** press **Review 1 request**. There is always a cart waiting; if not, wait a few seconds and it appears.
2. **On the record:**
   - read the policy decision (each rule shows *Observed*, *Limit* and *Result*);
   - press **Verify against this cart** and get **Match**;
   - press **Approve & capture** (or `A`, then `Enter`).

   Consent, order, authorization and capture fill in with real PayPal sandbox ids.
3. **Inbox → Refused:** open a **Blocked** request to see the failing rule, and that no consent or PayPal order exists.
4. **Agents → Desk kit → Test a request:** type `2 anti-fatigue standing mats for the studio` and press **Run** to watch DeepSeek, Channel3 and the policy work live. This only runs a test; nothing is ordered.
5. **Analytics:** the captured total matches the Inbox.

The demo workspace is shared, so other judges' approvals appear live. The full guide, with one
step for each claim, is in the repo: https://github.com/runake25/veto_v2/blob/main/submission/JUDGE-TESTING.md

---

## 6. Overall experience rating

The rating and the opinion are yours, so this is a draft built only from what happened during
the build. Edit it into your own words, and remove anything you don't agree with.

---

Building on the PayPal sandbox was a good experience. Orders v2 with `AUTHORIZE` then capture
fit an agent approval flow almost exactly. It gave us a clean point for a person to step in
before money moves, and the `PayPal-Request-Id` header made retries safe with very little
code. Sandbox accounts and test wallets were quick to set up.

The hardest part was Vault v3 with merchant-initiated payments. It took experimenting to learn
that an order charged against a vaulted wallet can come back already authorized, and to find
the right `stored_credential` fields. A short end-to-end example of "save a wallet, then charge
it later with no buyer present" would have saved us time. That flow is exactly what
agent-driven commerce needs. More generally, an official pattern for agent payments that need
human approval (authorize, hold, capture on consent) would help every team building in this
space.

---

## 7. Which AI tools have you leveraged while working on this project?

---

**Inside the product**

- **DeepSeek** (`deepseek-flash`, via the DeepSeek API). It extracts line items from a request, routes the request to the right agent, and picks which catalogue offer is the requested product. Prices, limits and payees stay in deterministic code.

**To build it**

- **Claude Code (Anthropic, Claude Opus).** Pair programming across the Python backend and the React console, tests, the PayPal settlement code, the documentation, and the demo-video script. It also did the research for the video using the Firecrawl web tools.
- **DeepSeek.** Early drafts of the console UI, later redesigned.

Product decisions, the policy and consent design, testing against the PayPal sandbox and the
final review were done by us.

---

## Appendix: prize opt-ins

On the submission form, opt into every prize below. If the form or the story has room for
prize-specific text, use these paragraphs.

### Best Use of PayPal + AI

Veto lets AI agents spend from a company PayPal account without handing them the wallet.
DeepSeek reads a request and routes it to the right agent. Plain code checks the priced cart
against that agent's policy, and when a rule asks for a person, PayPal is not called until
someone approves. Settlement is **Orders v2 `AUTHORIZE` then capture** against a vaulted
sandbox wallet, and every id is stored and shown. The approval is a single-use consent bound to
a SHA-256 of the exact cart, and its nonce is the `PayPal-Request-Id`, so a retry can't charge
twice. The model never sets a price, a limit or a payee.

### Best Use of Agentic Commerce

Agents reach Veto through an API key, Slack, or scheduled **standing jobs** that reorder
supplies inside a monthly envelope. Every route writes the same request and the same
append-only trail. Each agent is its own spending identity with its own budget, scope and
history. Refusals are first-class records. The pattern is *propose, check, approve, capture*:
agents get real purchasing power, and a person stays on every decision that crosses a line.

### Best Use of Channel3

Channel3 is the catalogue the agent buys from, not a lookup after the fact. Each cart line is
searched in parallel across merchants, priced from Channel3 data, and streamed into the console.
The merchant and category allowlists are enforced against Channel3's own data. An offer that
breaks a rule is marked with the rule and the number, not hidden. Any offer can be ordered
exactly as shown with **Request this**, and `/veto-check` in Slack shows the same catalogue
scored against the rules.

### Best Use of Render

The demo runs on Render's free Docker plan from a single `render.yaml`, with a health check at
`/api/health` and auto-deploy. The free disk is wiped on every restart, so on a cold start the
server rebuilds a month of history *through its own public API*: real Channel3 prices, real
policy checks, real PayPal sandbox captures, not a fixture file.

### Best Demo Delivery

A live demo opens in one click with a cart always waiting. The judge guide gives a 5-minute
path and one step for each claim. The video's key moment is approving a cart and watching
consent, order, authorization and capture land with real sandbox ids.
