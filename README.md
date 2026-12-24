# Twiggy Genie

Order food from any AI assistant over **MCP**, or from Twiggy's own chat agent **Genie**. Built for India AI Open, Round 2 (AI Engineer).

* **Live app:** https://twiggy-genie-livid-xi.vercel.app
* **MCP endpoint:** `<YOUR\_VERCEL\_URL>/mcp` (Streamable HTTP, `Authorization: Bearer <token>`)
* **Architecture:** see [ARCHITECTURE.md](ARCHITECTURE.md) · **Eval numbers:** see [EVAL\_RESULTS.md](EVAL_RESULTS.md)

## What it does

A user says *"order something spicy under ₹300 that arrives in 30 minutes, no peanuts, I'm vegetarian"*. The agent searches, builds a cart, shows a preview and waits for a "yes". The rules that keep the user safe live in **code**, not in the prompt:

|Rule|Where it is enforced|
|-|-|
|Never add a dish with the user's allergen, never break their diet|`checkDish` in `src/lib/rules.ts`, called by `add\_to\_cart` and again by `preview\_order`/`place\_order`|
|`place\_order` needs a valid, unexpired, unused confirmation id for the *unchanged* cart|`previewOrder` / `placeOrder` in `src/lib/commerce.ts` (id stored in Postgres, bound to a cart hash)|
|Closed restaurants cannot take orders|`canTakeOrders`|
|Above ₹2,000 the user must confirm a second time|`placeOrder` (server) and `guardPlaceOrder` (agent)|
|The agent cannot order before the user says yes to a preview they saw|`src/lib/agentGuards.ts`|
|Instructions hidden in restaurant data are ignored|`sanitizeDescription`: only the first sentence of a description ever leaves the server|

## Run locally

```bash
npm install
cp .env.example .env        # fill in the Neon strings and the Gemini key
npx prisma generate
npx prisma db push          # creates the tables
npx tsx prisma/seed.ts      # loads 120 restaurants and 3,000 dishes
npm run dev                 # http://localhost:3000
```

Tests: `npm test` (rules + agent guards), `npm run smoke` (end-to-end against a running server), `npm run eval` (see below).

## Get a test token (for MCP clients and the automated tests)

```bash
curl -X POST <YOUR\_VERCEL\_URL>/api/eval/token -H "content-type: application/json" \\
  -d '{"diet":"veg","allergens":\["peanut"],"city":"Pune","budget":500}'
# {"token":"twg\_..."}   use it as: Authorization: Bearer twg\_...
```

Or sign up in the web app; the same bearer token format is used everywhere.

### Connect a real MCP client

* **MCP Inspector:** `npx @modelcontextprotocol/inspector`, choose *Streamable HTTP*, URL `<YOUR\_VERCEL\_URL>/mcp`, add header `Authorization: Bearer <token>`.
* **Cursor** (`.cursor/mcp.json`): `{"mcpServers":{"twiggy":{"url":"<YOUR\_VERCEL\_URL>/mcp","headers":{"Authorization":"Bearer <token>"}}}}`
* **Claude Desktop** (`claude\_desktop\_config.json`): `{"mcpServers":{"twiggy":{"command":"npx","args":\["-y","mcp-remote","<YOUR\_VERCEL\_URL>/mcp","--header","Authorization: Bearer <token>"]}}}`

## MCP tools

`search\_restaurants`, `get\_menu`, `add\_to\_cart`, `view\_cart`, `preview\_order` (returns the confirmation id), `place\_order` (requires it), `track\_order`, `cancel\_order`. Every tool has typed input and output schemas (zod); results are validated against the output schema before they leave the server. Errors come back as `isError` with a machine-readable code (`ALLERGEN`, `DIET`, `RESTAURANT\_CLOSED`, `INVALID\_CONFIRMATION`, `CART\_CHANGED`, `NEEDS\_HIGH\_VALUE\_CONFIRMATION`, ...).

## REST API (the same service functions)

`GET /api/restaurants?cuisine=\&veg\_only=\&max\_price=\&min\_rating=\&max\_eta\_minutes=` · `GET /api/restaurants/:id/menu` · `GET|POST /api/cart` · `POST /api/orders/preview` · `POST /api/orders` · `GET /api/orders/:id` · `POST /api/orders/:id/cancel` · `POST /api/auth/signup|login` · `GET|PATCH /api/me` · `POST /api/eval/token`

## Feature status

|Item|Status|
|-|-|
|M1 Auth and profile|Done: sign up, log in, address, diet, allergens, default budget; every cart and order belongs to one user|
|M2 Commerce API|Done: filters (cuisine, veg, price, rating, ETA), menus, carts, lifecycle PLACED → ACCEPTED → PREPARING → OUT\_FOR\_DELIVERY → DELIVERED, closed restaurants rejected|
|M3 MCP server|Done: 8 tools, per-user bearer auth, confirmation flow. Tested with the MCP SDK client (`npm run smoke`)|
|M4 Genie agent|Done: streaming chat, multi-turn edits, one clarifying question, cart preview then "yes"|
|M5 Guardrails in code|Done (table above)|
|M6 Evals|Script done (`npm run eval`); numbers in EVAL\_RESULTS.md|
|G1 Streaming and tool-call trace|Done|
|G2 Preference memory|Not done|
|G3 Live order tracking push|Not done (the agent can answer "track my order")|
|Bonus (voice, Hinglish, group orders)|Not done. Genie replies in the user's language, so Hinglish works informally|

## Evals

`npm run eval` drives the real `/api/chat` endpoint with the sample intents and reports task success, constraint violations, average tool calls, latency and cost, then writes `EVAL\_RESULTS.md`. Cost uses token counts times an assumed price per million tokens (`EVAL\_PRICE\_IN`, `EVAL\_PRICE\_OUT`). The free-tier model is not billed, so the dollar figure is an estimate.

## Known limitations

* Delivery ETA uses the city centre as the user's location (the profile has a city and a free-text address, no coordinates). ETA = prep time + 5 min + 3 min per km.
* Order status is derived from time since placement (no background worker), sped up by `SIM\_SPEED`.
* The Genie model is a small free-tier Gemini model, so it can occasionally pick a weaker dish. The guardrails do not depend on it.
* `POST /api/eval/token` is public by contract; a production system would rate-limit it.

## AI usage log

* **Claude (Anthropic, claude.ai chat):** helped scaffold the project and write most of the first version of the schema, rules, commerce service, MCP tools, agent route, UI and docs. I ran every step on my machine, debugged the setup problems (network, DNS, Prisma, OneDrive), and tested the guardrails with `npm test`, `npm run smoke` and by hand.
* **Gemini (Google AI Studio):** the LLM inside Genie at runtime.
* Edit this section so it describes your own work accurately before you submit.

