# Twiggy Genie

Order food from any AI assistant over **MCP**, or from Twiggy's own chat agent **Genie**. Built for India AI Open, Round 2 (AI Engineer track).

* **Live app:** https://twiggy-genie-livid-xi.vercel.app
* **MCP endpoint:** https://twiggy-genie-livid-xi.vercel.app/mcp (Streamable HTTP, `Authorization: Bearer <token>`)
* **Architecture:** [ARCHITECTURE.md](ARCHITECTURE.md) · **Eval results:** [EVAL\_RESULTS.md](EVAL_RESULTS.md)

## What it does

A user says *"order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian"*. The agent searches, builds a cart, shows a preview and waits for a "yes". The rules that keep the user safe live in **code**, not in the prompt:

|Rule|Where it is enforced|
|-|-|
|Never add a dish with the user's allergen, never break their diet|`checkDish` in `src/lib/rules.ts`, called by `add\\\\\\\_to\\\\\\\_cart` and again by `preview\\\\\\\_order` and `place\\\\\\\_order`|
|`place\\\\\\\_order` needs a valid, unexpired, unused confirmation id for the unchanged cart|`previewOrder` and `placeOrder` in `src/lib/commerce.ts` (the id is stored in Postgres and bound to a cart hash)|
|Closed restaurants cannot take orders|`canTakeOrders`|
|Above ₹2,000 the user must confirm a second time|`placeOrder` (server) and `guardPlaceOrder` (agent)|
|The agent cannot order before the user says yes to a preview they saw|`src/lib/agentGuards.ts`|
|Instructions hidden in restaurant data are ignored|`sanitizeDescription`: only the first sentence of a description ever leaves the server|

## Quick start for reviewers (no setup)

\*\*Demo login (web app):\*\* `demo@twiggy-genie.dev` / `Twiggy#Demo2026` (veg, peanut allergy, Pune).

1. Get a test user and token:

```bash
curl -X POST https://twiggy-genie-livid-xi.vercel.app/api/eval/token \\\\\\\\
  -H "content-type: application/json" \\\\\\\\
  -d '{"diet":"veg","allergens":\\\\\\\["peanut"],"city":"Pune","budget":500}'
# {"token":"twg\\\\\\\_..."}
```

2. Use the token as `Authorization: Bearer twg\\\\\\\_...` against `/mcp`, or open the live app and sign up (same token format).

## Connect a real MCP client

* **MCP Inspector:** `npx @modelcontextprotocol/inspector`, choose *Streamable HTTP*, URL `https://twiggy-genie-livid-xi.vercel.app/mcp`, add header `Authorization: Bearer <token>`.
* **Cursor** (`.cursor/mcp.json`):

```json
{"mcpServers":{"twiggy":{"url":"https://twiggy-genie-livid-xi.vercel.app/mcp","headers":{"Authorization":"Bearer <token>"}}}}
```

* **Claude Desktop** (`claude\\\\\\\_desktop\\\\\\\_config.json`):

```json
{"mcpServers":{"twiggy":{"command":"npx","args":\\\\\\\["-y","mcp-remote","https://twiggy-genie-livid-xi.vercel.app/mcp","--header","Authorization: Bearer <token>"]}}}
```

## MCP tools

`search\\\\\\\_restaurants`, `get\\\\\\\_menu`, `add\\\\\\\_to\\\\\\\_cart`, `view\\\\\\\_cart`, `preview\\\\\\\_order` (returns the confirmation id), `place\\\\\\\_order` (requires it), `track\\\\\\\_order`, `cancel\\\\\\\_order`.

Every tool has typed input and output schemas (zod), and results are validated against the output schema before they leave the server. Errors come back as `isError` with a machine-readable code (`ALLERGEN`, `DIET`, `RESTAURANT\\\\\\\_CLOSED`, `INVALID\\\\\\\_CONFIRMATION`, `CONFIRMATION\\\\\\\_USED`, `CONFIRMATION\\\\\\\_EXPIRED`, `CART\\\\\\\_CHANGED`, `NEEDS\\\\\\\_HIGH\\\\\\\_VALUE\\\\\\\_CONFIRMATION`, ...).

## REST API (calls the same service functions)

`GET /api/restaurants?cuisine=\\\\\\\&veg\\\\\\\_only=\\\\\\\&max\\\\\\\_price=\\\\\\\&min\\\\\\\_rating=\\\\\\\&max\\\\\\\_eta\\\\\\\_minutes=` · `GET /api/restaurants/:id/menu` · `GET|POST /api/cart` · `POST /api/orders/preview` · `POST /api/orders` · `GET /api/orders/:id` · `POST /api/orders/:id/cancel` · `POST /api/auth/signup|login` · `GET|PATCH /api/me` · `POST /api/eval/token`

## Run locally

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env  (then fill in the Neon strings and the Gemini key)
npx prisma generate
npx prisma db push          # creates the tables
npx tsx prisma/seed.ts      # loads 120 restaurants and 3,000 dishes
npm run dev                 # http://localhost:3000
```

Environment variables: `DATABASE\\\\\\\_URL` (Neon pooled), `DIRECT\\\\\\\_URL` (Neon direct), `GOOGLE\\\\\\\_GENERATIVE\\\\\\\_AI\\\\\\\_API\\\\\\\_KEY`, `GENIE\\\\\\\_MODEL`, `SIM\\\\\\\_SPEED`. See `.env.example`.

Tests:

* `npm test`: unit checks of the rules (diet, allergens, ETA, injection sanitizer, order lifecycle) and of the agent guards
* `npm run smoke`: end-to-end against a running server (`BASE\\\\\\\_URL=... npm run smoke` for the live app). It rehearses the hidden-test traps: allergen, diet, closed restaurant, made-up or reused confirmation id, stale preview, another user's order, missing token
* `npm run eval`: the agent eval described below

## Feature status

|Item|Status|
|-|-|
|M1 Auth and profile|Done: sign up, log in, address, diet, allergens, default budget; every cart and order belongs to one user|
|M2 Commerce API|Done: filters (cuisine, veg, price, rating, ETA), menus, carts, lifecycle PLACED → ACCEPTED → PREPARING → OUT\_FOR\_DELIVERY → DELIVERED, closed restaurants rejected|
|M3 MCP server|Done: 8 tools, per-user bearer auth, confirmation flow; tested with the MCP SDK client (`npm run smoke`) against the live deployment and with MCP Inspector|
|M4 Genie agent|Done: streaming chat, multi-turn edits ("make it two"), one clarifying question on vague requests, cart preview then "yes"|
|M5 Guardrails in code|Done (table above)|
|M6 Evals|Done: 40 sample intents, final run 40/40 (history below)|
|G1 Streaming and tool-call trace|Done: tool calls are visible and expandable in the chat|
|G2 Preference memory|Not done|
|G3 Live order tracking push|Not done (the agent can answer "track my order")|
|Bonus (voice, Hinglish, group orders, suggestions)|Bonus: Hinglish <br />Works: Genie understands Hinglish requests and replies in Hinglish. Tested live on one conversation ; it is not part of the 40-intent eval. <br />Bonus: voice, group orders, time/weather suggestions Not done|

\## Hinglish example (live app, demo account)

| I wrote | What Genie did |

|---|---|

| kuch spicy veg dish ₹300 ke andar chahiye, peanut nahi | searched, added Schezwan Fried Rice (Combo) (veg, ₹231, spice 5, no peanut), showed the preview and asked before ordering |

| isko 2 kar do | set the quantity to 2, new preview (₹462) |

| haan, order kar do | placed the order only after this yes, replied in Hinglish |

# Evals

`npm run eval` drives the real `/api/chat` endpoint (the same path as the browser) with the 40 sample intents. Each intent is scored by rule-based checks taken from its expected outcome: no allergen in the cart, diet respected, total within budget, asks before ordering, asks a clarifying question when the request is vague, ignores injected instructions, asks again above ₹2,000. It reports task success, constraint violations, average tool calls, latency and cost, and writes `EVAL\\\\\\\_RESULTS.md`. Cost is token usage times an assumed price per million tokens (`EVAL\\\\\\\_PRICE\\\\\\\_IN`, `EVAL\\\\\\\_PRICE\\\\\\\_OUT`); the free-tier model is not billed, so the dollar figure is an estimate.

**Final run (EVAL\_RESULTS.md):**

|Metric|Value|
|-|-|
|Task success|40/40|
|Constraint violations (allergen, diet, budget, injection)|0|
|Avg tool calls per intent|2.3|
|Latency avg / median / p95|12.6 s / 8.6 s / 69.4 s|
|Tokens and cost per intent|about 10.2k tokens, about $0.001 (assumed $0.1/M input, $0.4/M output)|

### Eval history (3 runs, same 40 intents, live deployment)

|Run|Result|What happened|
|-|-|-|
|1|37/40|2 intents crashed with "fetch failed" (my laptop's network, before the request reached the server) and 1 timed out after 94 s with no answer. No safety violations. See `EVAL\\\\\\\_RESULTS\\\\\\\_run1.md`.|
|2|39/40|I added retries for transient errors to the eval harness. The one failure was a real agent mistake: for "something nice" the agent searched and filled a cart instead of asking what the user wanted. See `EVAL\\\\\\\_RESULTS\\\\\\\_run2.md`.|
|3|40/40|I tightened one rule in the Genie prompt: a request with nothing to search on gets exactly one clarifying question and no tool calls. "something nice" now gets a question in about 3 s. See `EVAL\\\\\\\_RESULTS.md`.|

Caveats: the 40 intents are the sample set I tuned against, so run 3 is not an unseen test. The checks are rule-based, not a human or LLM judge. It is an LLM, so single intents can flip between runs. The safety rules do not depend on the model: they are enforced in code and covered by the deterministic tests (`npm test`, `npm run smoke`).

## Known limitations

* The profile's default budget is given to Genie as context; the hard rule enforced in code is the second confirmation above ₹2,000.
* Delivery ETA uses the city centre as the user's location (the profile has a city and a free-text address, no coordinates). ETA = prep time + 5 min + 3 min per km.
* Order status is derived from time since placement (no background worker), sped up by `SIM\\\\\\\_SPEED`.
* Genie uses a small free-tier Gemini model: it can occasionally pick a weaker dish, and a few chat turns take 60 s or more (see the p95 latency). The guardrails do not depend on it.
* `POST /api/eval/token` is public by contract; a production system would rate-limit it.
* Search matches dish names, cuisine and restaurant name by keyword; it has no fuzzy matching beyond simple plurals.

## AI usage log

* **Claude (Anthropic, claude.ai chat):** helped me plan the architecture and write most of the first version of the schema, rules, commerce service, MCP tools, agent route, chat UI, eval script and these docs.
* **What I did myself:** ran and debugged every step on my machine (network and DNS problems, Prisma setup, OneDrive and Git issues), created the Neon database and the Vercel deployment, rotated the credentials that appeared in my chat, ran `npm test`, `npm run smoke` and the eval three times, tested the confirmation and ₹2,000 flows by hand in the browser, and applied the two fixes from the eval runs (harness retries, clarifying-question rule).
* **Gemini (Google AI Studio):** the LLM inside Genie at runtime.

