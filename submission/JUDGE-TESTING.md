# Testing Veto: judge guide

Veto is the approval and consent layer between AI agents and a company PayPal account. An
agent proposes a cart, the agent's policy checks it, a person approves it when a rule asks
for that, and PayPal captures money only against that approval. Everything below runs on
**PayPal sandbox money**, so nothing is really charged.

**Live demo:** <https://veto-bracken-field.onrender.com> · **Source:** <https://github.com/runake25/veto_v2>

> The demo runs on a free Render instance. If it has been idle, the first load can take about a
> minute while it wakes and rebuilds its history through the real pipeline. The page shows a
> loading sheet meanwhile. Request numbers and agent ids are regenerated on every rebuild, so
> this guide names things by what they are, not by id.

## Access

| Surface | How to get in |
|---|---|
| **Console** | Open the live URL and press **Open the demo workspace**. No credentials are needed. Or sign in as `caroline@brackenfield.demo` / `veto-demo-2026` (approver: approves, vetoes and voids). |
| **Admin seat** | `ops@brackenfield.demo` / `veto-demo-2026`. You only need it to mint API keys, rename the workspace or change settings. |
| **Slack** | [Join the Veto llc workspace](https://join.slack.com/t/vetollc/shared_invite/zt-4drdephaf-2GOX~63llMwFmLJPM7XFRQ). The same link is on **Integrations → Slack** in the console. The bot is `@veto`; try `/veto-help`. |
| **API** | No key is shared. Sign in as admin, then open **Integrations → Agent API keys → New key**. The secret is shown once, and the exact `curl` command is on that card. |

The demo workspace is **Bracken & Field**: four agents, two people and a $2,850 monthly budget.

**There is always a request for you to approve.** The workspace is shared by every judge. Whenever
someone opens the demo and nothing is waiting, Veto raises a fresh cart through the real pipeline:
model routing, a live Channel3 price, the policy check and a new consent. Its audit trail says
*"raised by the demo so every visitor has a cart to approve"*, so it never pretends an agent sent it.
If the Overview shows nothing waiting, give it a few seconds; the board updates live.

## 5-minute path (the core claim)

1. **Overview.** Open the live URL and press **Open the demo workspace**. You will see:
   - **Pending approval**, **Captured this month** and **Budget remaining**, with a split budget meter;
   - the **Awaiting approval** queue (usually a 27-inch 4K monitor, around $270);
   - **Recent activity** and the agents.

   Press **Review 1 request**.
2. **Approve it.** On the waiting record:
   - **Read the policy decision.** It is a table of every rule that fired, with *Observed*, *Limit*
     and *Result*, and a "To pass" hint under each rule.
   - **Settlement** shows four empty steps, because **no PayPal object exists yet**. A request
     cannot spend without an approval.
   - **Consent** shows the SHA-256 fingerprint of the cart and a live expiry countdown. Press
     **Verify against this cart**: your browser recomputes the hash from the cart lines on the page
     and reports **Match**.
   - Press **Approve & capture** (or the `A` key) and confirm. The settlement steps fill in one by one:
     **Consent signed → Order created → Authorized → Captured**, each with its real PayPal sandbox id.
     The Overview updates live.
   - Prefer not to spend it? Press **Veto** (`V`) instead. Nothing moves, the trail records the
     refusal, and a fresh cart is raised for the next judge.
3. **Check the money evidence.** Open **Inbox → Captured** and open any request that went through
   approval:
   - the PayPal order, authorization and capture ids;
   - the consent fingerprint, its *Used* time and its window;
   - the append-only **Audit trail**.

   Only captured money counts as spend.
4. **See a refusal.** Open **Inbox → Refused** and choose a **Blocked** request (for example the
   coffee machine for the kitchen). The record shows the failing rule with its numbers, and that
   no consent and no PayPal object exist.
5. **Test an agent.** Go to **Agents → Desk kit**. There you will find its policy figures (monthly,
   per order, per item, approval above), its scope, two standing jobs, a dry run and its orders.
   - In **Test a request**, type `2 anti-fatigue standing mats for the studio` and press **Run**.
   - The streamed pipeline prices a real Channel3 offer, shows the decision (in our test it crossed
     the $50 approval line) and the catalogue around it.
   - Any row can be sent with **Request this**, which creates a real request.
6. **Compare with Analytics.** **Analytics** shows **Captured**, **Pending approval**, **Blocked or
   vetoed** and **Requests**. These reconcile with the Overview and the Inbox. The views *by agent*,
   *by category* and *Daily numbers* all read the same rows.
7. **Slack.** Join the workspace, then try:
   - `/veto-status` shows the waiting cart with **Approve / Veto** buttons;
   - `/veto-budget` gives the same money as Analytics;
   - `/veto 2 packs of bamboo toilet paper` runs the real pipeline from Slack;
   - `/veto-check paper towels` shows the rule-scored catalogue;
   - `/veto-routines` lists the standing jobs, and `/veto-help` lists everything.
8. **Integrations.**
   - **Money:** the PayPal wallet state, mode and vault, and the Orders v2 authorize-then-capture flow.
   - **Access:** agent API keys (mint, revoke, a one-line `curl`) and the Slack endpoints with their
     signature state.

## Full checklist: every strength, one step each

| # | Strength | Where | Do | What proves it |
|---|---|---|---|---|
| 1 | **Policy engine:** auto-approve / approval required / block | Inbox and records | Compare a captured record, the waiting record and a blocked one | Each decision stores the rules that fired, with observed value, limit and result |
| 2 | **Agent policy** | Agent page | Read the monthly, per-order, per-item and approval-above figures, plus merchants, categories and exceptions | The figures that judged the requests are visible and match the records |
| 3 | **Consent is a separate object** | Any approved record → Consent | Press **Verify against this cart**; read single-use, window and *Used* | No consent means no order; the hash binds the approval to that exact cart, and the browser proves it |
| 4 | **PayPal Orders v2** | Captured record → Settlement | Read the order → authorization → capture ids | Money moves only at capture; retries reuse the consent nonce as the idempotency key |
| 5 | **Refusals leave receipts** | Inbox → Refused, Inbox → Voided | Open a blocked, a vetoed and a voided record | Each shows its trail and reasons, and has no PayPal object |
| 6 | **Channel3 catalogue** | Agent page → Test a request → Similar offers | Run a cart; inspect offers, merchants and prices | Real offers, scoped to the agent's rules; offers that break a rule are marked, not hidden |
| 7 | **Several ways in, one record** | Inbox → Source column | Slack request, console **Request this**, API-key `curl` | All land in the same store with the same trail (Source: Web / Routine / API key / Slack) |
| 8 | **Slack integration** | Slack workspace | `/veto`, `/veto-check`, `/veto-status`, `/veto-budget`, `/veto-routines`, `/veto-help`, and the Approve/Veto buttons | Signed commands answer; a Slack approval writes the same store the console reads |
| 9 | **Standing jobs** | Agent page → Standing jobs | Open the `⋯` menu: **Run now**, pause, edit; check the monthly envelope and recent runs | A run is a real request (Source: Routine) under the same rules |
| 10 | **Orders per agent** | Agent page → Orders | Read the latest requests: amount, status, who asked, who approved | Every spend traces to a person and a record |
| 11 | **Live board (SSE)** | Overview / Inbox | Leave it open, then act from Slack or another tab | "Updated HH:MM · Live", and rows change without a reload |
| 12 | **Keyboard approvals** | A waiting record | `A` to approve or `V` to veto, `Enter` to confirm, `Esc` to cancel | The same confirm step as the buttons |
| 13 | **Roles and settings** | Settings (admin vs approver) | Sign in as `ops@…` and as `caroline@…` | Admin-only actions (keys, workspace rename) vs the approver's read-only view with reasons |
| 14 | **Reliability and honesty** | `/api/health` | Open it | `ok`, `paypal: sandbox`, `vault: true`, `seeded: true`; the free instance's history is replayed through the real pipeline, never hand-written |
| 15 | **No real money** | Any screen | Everything above | Sandbox only; refunds are out of scope (Void withdraws an uncaptured request) |

## Optional: API-key test (admin)

Mint a key on **Integrations**, then run the command the card shows:

```bash
curl -s -X POST https://veto-bracken-field.onrender.com/api/v1/requests \
  -H "Authorization: Bearer vkey_…" \
  -H "Content-Type: application/json" \
  -d '{"text":"2 packs of bamboo toilet paper"}'
```

That request runs the same path: extract → catalogue → price → policy check → consent → PayPal. It
appears in the Inbox with Source **API key**, and is captured in the sandbox if it passes the policy.

## Known limits (deliberate)

- **Sandbox only.** Nothing is really charged. A capture cannot be reversed in this build;
  `Void` only withdraws an uncaptured request.
- **One shared demo workspace.** Other judges' approvals and vetoes appear live. There is one
  approver seat, and no multi-currency or accounting export.
- **Category rules are the weakest signal.** Merchant, per-item, per-order and threshold rules do
  the real work.
- **Arranged timestamps.** The demo's history is genuine, but its timestamps are spread across the
  month so Analytics has a month to draw. Rules, consents and PayPal ids are real.
- **Free-instance resets.** The demo resets when the free instance sleeps or redeploys, and
  rebuilds itself through the real pipeline on the next visit.

## Reproduce / verify (optional)

```bash
python3 -m unittest discover -s tests   # 362 tests
python3 tools/check_m4.py               # 42 read-only checks over HTTP
python3 tools/check_polish.py           # 21 read-only checks over HTTP
cd web && npm run build                 # tsc + vite build
```

You can re-prove the Slack wiring without spending anything with `python3 slack/verify.py`. Add
`--live` only if you want it to post a real `/veto`.
