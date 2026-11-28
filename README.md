<div align="center">

# Veto

**Give AI agents a budget, not the wallet.**

Veto sits between your AI agents and the company PayPal account.
Inside the rules, PayPal pays automatically. Over the line, a person approves. Outside them, it's refused.
Every decision leaves a receipt.

[![live demo](https://img.shields.io/website?url=https%3A%2F%2Fveto-bracken-field.onrender.com%2Fapi%2Fhealth&label=live%20demo&style=flat-square&up_message=online&down_message=waking%20up&cacheSeconds=300)](https://veto-bracken-field.onrender.com)
[![ci](https://github.com/runake25/veto_v2/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/runake25/veto_v2/actions/workflows/ci.yml)
![PayPal Orders v2 sandbox](https://img.shields.io/badge/PayPal-Orders%20v2%20sandbox-003087?style=flat-square)
![Channel3](https://img.shields.io/badge/catalogue-Channel3-1b3f63?style=flat-square)
![DeepSeek](https://img.shields.io/badge/extraction-DeepSeek-4d6bfe?style=flat-square)

### [Open the live demo →](https://veto-bracken-field.onrender.com)

Sign in with `caroline@brackenfield.demo` · `veto-demo-2026`, or press **Open the demo workspace**.
The first visit after a quiet spell can take about a minute while the free server wakes up.

**Try it in Slack:** [join the demo workspace](https://join.slack.com/t/vetollc/shared_invite/zt-4drdephaf-2GOX~63llMwFmLJPM7XFRQ) and type `/veto 2 packs of bamboo toilet paper`

<sub>Built for the PayPal AI Hackathon · sandbox money only · [judge testing guide](submission/JUDGE-TESTING.md)</sub>

</div>

---

## Veto in 30 seconds

AI agents can already shop and pay. A company has two bad options: hand an agent the wallet, or
approve every purchase by hand. Veto is the middle: a finance lead gives each agent a budget and
rules, and plain code applies them to every cart.

| The cart is… | What Veto does | PayPal |
|---|---|---|
| **Inside the rules** | Pays on its own | Order authorized and captured, no human |
| **Over a line** (e.g. above the approval threshold) | Waits for a person, in the console or in Slack | No order exists until someone approves |
| **Outside the rules** (e.g. over budget, wrong merchant) | Refuses, with the rule and the numbers | No consent, no order, no money |

**Four ways to buy, one set of rules:** ask in Slack (`/veto`), ask in a team channel where an
approver can click Approve, set a standing job (daily, weekly or monthly), or connect your own
agent with an API key. Every route writes the same record.

## One purchase, start to finish

```mermaid
flowchart LR
    IN["Slack · team channel<br/>standing job · API key"] --> E["DeepSeek<br/>what + how many"]
    E --> C["Channel3<br/>real products, real prices"]
    C --> J{"policy<br/>(plain code)"}
    J -->|inside the rules| P["consent → PayPal order<br/>→ authorize → capture"]
    J -->|over a line| H["waits for a person"]
    J -->|outside the rules| B["refused<br/>no order, no money"]
    H -->|approve| P
    H -->|veto| V["no money"]
    P --> R["receipt: cart · rules · consent · PayPal ids"]
    B --> R
    V --> R
```

1. **Someone asks.** "Order a 27-inch monitor for the design team", in Slack or through the API.
2. **DeepSeek reads it**, and only reports *what* and *how many*. The model never sets a price,
   a limit or a payee.
3. **Channel3 finds real products** from real merchants and prices every line.
4. **Plain code checks the cart** against that agent's policy: monthly budget, per-order and
   per-item caps, merchant and category lists, approval threshold. Every rule records what it
   saw and where the line is.
5. **Approval is bound to the exact cart.** It's a SHA-256 fingerprint of the lines, works once, and
   expires. Its nonce is PayPal's idempotency key, so a retried approval can't charge twice.
6. **PayPal Orders v2** authorizes, then captures. Only captured money counts as spend.

## Where to look in the code

| What it does | File |
|---|---|
| The rules: one pure function, no IO, no model, no PayPal | [`veto/policy.py`](veto/policy.py) |
| The only prompt: text → items, never prices or payees | [`veto/prompts.py`](veto/prompts.py) |
| Text → items → Channel3 offers → priced cart → decision | [`veto/pipeline.py`](veto/pipeline.py) · [`veto/channel3.py`](veto/channel3.py) |
| Cart fingerprint and the consent window | [`veto/consent.py`](veto/consent.py) |
| The only module that moves money: order → authorize → capture | [`veto/settlement.py`](veto/settlement.py) · [`veto/paypal_client.py`](veto/paypal_client.py) |
| What gets written for each request, and what happens next | [`veto/requests.py`](veto/requests.py) |
| Slack commands (`/veto`, `/veto-budget`, …) and the Approve button | [`veto/slack_commands.py`](veto/slack_commands.py) · [`slack/`](slack/) |
| Standing jobs: daily, weekly, monthly | [`veto/routines.py`](veto/routines.py) |
| Which agent owns a request | [`veto/routing.py`](veto/routing.py) |
| Passwords, sessions, agent API keys | [`veto/auth.py`](veto/auth.py) |
| One SQLite file, one append-only trail | [`veto/store.py`](veto/store.py) |
| The HTTP runner: API, Slack, live feed, console | [`server.py`](server.py) |
| The console (React 19 + TypeScript) | [`web/src/`](web/src/) |
| 362 tests, standard library only | [`tests/`](tests/) |

```
server.py     one HTTP runner: API · Slack · live feed · built console
veto/         policy · pipeline · channel3 · consent · settlement · paypal_client ·
              requests · routines · routing · slack_commands · auth · store
web/src/      React console source        app/     the built console it serves
tests/        362 tests                   tools/   live check scripts
slack/        app manifest + signature check
submission/   judge testing guide and the Devpost write-up
DESIGN.md · SPEC.md · PRODUCT.md · Dockerfile · render.yaml
```

## Built with

| Piece | What it does here |
|---|---|
| **[PayPal Orders v2](https://developer.paypal.com/api/rest/)** (sandbox) | The money: `AUTHORIZE` intent, then capture. Every order, authorization and capture id is stored on the request. |
| **[Channel3](https://trychannel3.com)** | The catalogue: real products and offers from many merchants, priced per line. An offer that breaks a rule is shown with the rule, not hidden. |
| **DeepSeek** | Reads the request (what, how many) and routes it to the right agent. Nothing else. |
| **Slack** | One request URL, six signed commands; Approve and Veto buttons write the same record as the console. |
| **Python standard library + SQLite** | One runner, no framework, one auditable trail. |
| **React 19 + TypeScript** | The console, with a live feed over server-sent events. |
| **Render** | Hosts the demo from the `Dockerfile` and `render.yaml`. |

## Run it locally

Python 3.12+ (the backend has no dependencies) and Node 22+ for the console.

```bash
cp .env.example .env
cd web && npm ci && npm run build && cd ..
python3 server.py        # http://127.0.0.1:8787
```

No PayPal keys needed: without them the runner uses a small local stand-in for the PayPal
endpoints. With `PAYPAL_LIVE=1` and a vaulted sandbox wallet (`PAYPAL_VAULT_ID`), captures are
real sandbox captures with real ids.

## Check it

```bash
python3 -m unittest discover -s tests   # 362 tests
python3 tools/check_m4.py               # 42 checks: every number a screen shows (read-only)
python3 tools/check_polish.py           # 21 checks: live feed, filters, delete guards
python3 tools/check_m3.py               # 19 checks: the request loop over HTTP
python3 tools/check_pipeline.py         # edge cases: what must resolve, what must be refused
cd web && npm run build                 # type check + build
```

## About the hosted demo

The demo runs on Render's free plan, which sleeps after 15 idle minutes and wipes its disk. On a
cold start the server rebuilds a month of history through its own public API (the same pipeline
a person or agent uses), so Analytics has a month to show and there is always one cart waiting
for approval. Requests, rules, consents and PayPal sandbox ids are all real; only the replayed
dates are arranged.

## Limits

Sandbox money only, no real charges. No refunds (`void` withdraws a request before capture). One
workspace per server; no multi-currency, accounting export or team management. Category rules are
the weakest signal; merchant, unit, cap and threshold rules do the real work.

---

MIT licence · built for the PayPal AI Hackathon, 2026 · [design notes](DESIGN.md) · [spec](SPEC.md) · [product](PRODUCT.md) · [judge testing guide](submission/JUDGE-TESTING.md)
