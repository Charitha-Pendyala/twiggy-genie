# Twiggy Genie

Order simulated food from a web chat or a remote MCP client. The same eight typed operations power both. Includes the supplied 120 restaurants, 3,000 dishes in six cities, and 40 intent fixtures. No payments, real deliveries, paid API keys or hosted language model.

[Architecture](ARCHITECTURE.md) · [Demo and interview guide](docs/WALKTHROUGH.md) · [Deployment and submission checklist](docs/SUBMISSION.md) · [Run data](tests/results.json)

## Live app and evaluator links

- **[Open Twiggy Genie](https://twiggy-genie.charithapendyala30.workers.dev/)** — simulated ordering, no platform login required. Use only fictional details.
- **MCP:** `https://twiggy-genie.charithapendyala30.workers.dev/mcp` (Streamable HTTP, bearer token on every request)
- **Test token:** `POST https://twiggy-genie.charithapendyala30.workers.dev/api/eval/token` (example below)
- **[Health check](https://twiggy-genie.charithapendyala30.workers.dev/api/health)**

Try **“Order paneer biryani”** in Hyderabad, then **“make it two”**. Verify the cart and price before replying **“yes”**. Try **“track my order”** or use the order panel. Refresh to check that the same session retains its order. A different guest should see a separate cart.

## Start locally

Use Node 24 and npm. From the directory containing package.json:

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000. The server applies the SQL migration on first boot. The JSON files in data/ are read-only seeds; the duplicate CSV exports are not needed. SQLite lives at `var/twiggy.sqlite` by default. Use `.env.example` for optional host, port and DB path overrides. The start script reads the process environment, not a file automatically. No network requests to an LLM.

**Test logins.** You start with an isolated guest account. For a repeatable named login run `npm run demo` in another terminal against the running local app, or `npm run demo -- https://twiggy-genie.charithapendyala30.workers.dev` against your own deployment. It prints a newly registered test email and unique password. Open the account menu → Sign in. Alternatively choose Create account and use your own test email and a 10–128 character password. Signing up creates a separate cart, not a guest-cart migration. No shared test password is committed.

Try “my usual” to preview a repeat order. “Something spicy under ₹400” then “swap it for something less spicy” exercises the substitution flow.

## Evaluator token and remote MCP

This command creates a fresh, isolated test account on the live app. For a local test replace the origin with `http://localhost:3000`:

```sh
curl -sS -X POST https://twiggy-genie.charithapendyala30.workers.dev/api/eval/token \
  -H 'Content-Type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Hyderabad","budget":500}'
```

Response: `{"token":"<opaque bearer>"}`. Send `Authorization: Bearer <token>` on every tool request. Accepted diets: `veg`, `jain`, `eggetarian`, `nonveg`. Optional `address` and paired `lat`, `lng`. Omit the budget for an uncapped test. Do not put a token in a URL, screenshot, repository or chat log.

**Real client.** In a trusted client with custom headers, use Streamable HTTP at `https://twiggy-genie.charithapendyala30.workers.dev/mcp` with that Authorization header, then list tools. For a shared web/MCP cart use Account → MCP connection in the app instead of minting a new account. The included SDK client in `tests/contract.test.mjs` connects, discovers typed input/output schemas and calls all eight tools. No desktop client or OAuth registration is required by the test program. Stateless HTTP POST responses use JSON; an authenticated GET is intentionally 405.

### Example manual run

Use the Hyderabad token above. These are tool arguments, not raw JSON-RPC envelopes. Inspect the result at each step. All prices are INR.

| Tool | Example input | Purpose |
| --- | --- | --- |
| search_restaurants | `{"query":"Paneer Biryani","max_price":350,"max_eta_minutes":55}` | Open matches; also supports cuisine, min_rating, veg_only, spice and other filters |
| get_menu | `{"restaurant_id":"R004"}` | Eligible menu; check the dish ID |
| add_to_cart | `{"dish_id":"D0076","quantity":1}` | Add to the caller's single-restaurant cart |
| view_cart | `{}` | See items, total and ETA |
| preview_order | `{}` | Show the full summary and retain confirmation_id for five minutes |
| place_order | `{"confirmation_id":"<from preview>"}` | Only after an affirmative answer |
| track_order | `{"order_id":"<from placement>"}` | Omit ID for the latest order |
| cancel_order | `{"order_id":"<from placement>"}` | Only before preparation starts |

For absolute edits use `mode:"set"`; quantity zero removes. For substitutions send `replace_dish_id` and the new `dish_id`. Request-level protections include `max_total`, `max_eta_minutes` and `exclude_allergens`. A client should pass the user's temporary constraints to mutations, not just discovery. Stored profile restrictions never depend on the client doing this.

**Two approvals:** With a new uncapped Hyderabad vegetarian profile, add seven D0076 (₹2,401). Preview, ask for approval, then call place_order. Above ₹2,000 the first attempt returns `SECOND_CONFIRMATION_REQUIRED` and no order, even if the caller sent the flag early. Ask again with the amount. Only on renewed consent repeat with the same confirmation_id and `confirm_high_value:true`. A budget violation cannot be confirmed away. Changed or expired previews require a new review. The API cannot independently prove that a third-party client displayed the question; that client must obtain consent.

## Reproduce the results

```sh
npm test
npm run eval
npm run build
npm run smoke
npm run check-live -- https://twiggy-genie.charithapendyala30.workers.dev
```

- `test` runs the contract suite; `eval` runs all prompts through the API handlers using a temporary SQLite database. Neither requires a running server.
- `smoke` serves the built app on an ephemeral loopback port, checks the page and assets, and runs both suites. Set `REPORT=tests/results.json` before the smoke command to regenerate the checked-in report. Never point a test script at a host you do not own.
- `check-live` takes an HTTPS origin only. It rejects anonymous redirects, runs client/API tests and every sample intent, and requires at least 35 completions, no measured violations and no transport failures. Some unit tests deliberately stay local, including clock and race fixtures. The check creates test accounts and simulated orders on the target; it does not verify hosting longevity, every browser interaction or hidden tests.

### Production results — Cloudflare Workers + D1

Run from the project root after `npm ci`. This creates isolated accounts and simulated orders on the deployed service.

```sh
npm run check-live -- https://twiggy-genie.charithapendyala30.workers.dev
```

The mixed suite passed **13/13** checks. The official MCP SDK connected at `/mcp`, discovered all eight typed tools and exercised them with separate bearer tokens. The account and chat tests used the public service. Pure logic, simulated-clock and concurrency fixtures stayed local.

| Metric | Production HTTP run |
| --- | ---: |
| Public intents completed | 35 / 40 (87.5%) |
| Detected constraint violations | 0 |
| Mean tool calls per intent | 5.88 |
| Mean cumulative chat API latency per intent | 368.62 ms |
| Paid model cost | US$0 |

Cases 5, 15, 20, 29 and 34 did not complete. The reasons are explained below. These are the public examples, not the competition's hidden tests. The time includes network calls from the test machine and will vary. The checked-in JSON is the local run, not this deployment measurement.

### Recorded run (local HTTP, Node 24, SQLite)

| Metric | Result |
| --- | ---: |
| Contract / integration checks | 13 / 13 |
| Task success | 35 / 40 (87.5%) |
| Constraint violations detected by the harness | 0 |
| Mean tool invocations per intent | 5.88 |
| Mean cumulative chat API latency per intent | 5.12 ms |
| Paid model inference | US$0 |

Each fixture gets a new token. The test posts the supplied request, checks the returned cart, suggestions and action against the source data and expectations, and sends approval for previews. Calls include those subsequent turns. Local timing excludes signup, client rendering, animated streaming, user thinking time and public network latency. It is not a hosting benchmark. The grader checks specific observable outcomes, not every semantic nuance or real food safety. No external inference bill; compute and hosting are not included.

**Failures, not waived:** #5 asks for ten paneer biryanis in Pune with a ₹400 budget and expects a high-value flow. Genie asks about alternatives instead of breaching the cap. #15 and #29 cannot match chicken biryani for two in Delhi and Pune. #20 and #34 have no matching dessert under ₹150 in Mumbai and Hyderabad. The agent asks before substituting, which does not complete those four orders. The high-value mechanism is tested independently using available food and a compatible budget. See `tests/results.json` for the actual replies.

## Feature status and boundaries

| Area | In this build |
| --- | --- |
| M1 | Signup/login, guest token, address, city, diet, exclusions, budget and user-scoped storage. |
| M2 | Filtered catalogue, travel-based ETA, quantity edits, substitutions, tracking, cancellation and simulated delivery. |
| M3 | Official MCP SDK, stateless Streamable HTTP at `/mcp`, bearer sessions, typed tools and confirmation gating. Verified on Cloudflare with an MCP SDK client, not a hosted assistant account. |
| M4 | English ordering, slot extraction, context, typo suggestions, swaps and explicit checkout. Genie uses shared in-process tool handlers, not a self-HTTP loop. It is a deterministic planner with local TF-IDF name retrieval, not an unrestricted LLM. Unseen paraphrases can fail. |
| M5 | Profile and cart enforcement in commerce code, high-value gate, stripped merchant descriptions. Only declared metadata and conservative name tags are available; cannot verify ingredients or cross-contact. Simulation only. |
| M6 | All 40 public intents, the checked-in local run and the production run above. No hidden-test score claimed. |
| Extras | Streamed text chunks and tool trace after planning, last-order memory with revalidation, SSE delivery status, some Hinglish phrases and optional browser speech input/output. Speech depends on browser permissions and was not tested with a physical microphone. No group checkout or live weather. |

### HTTP surface

`GET /api/health`, `POST /api/eval/token`, `POST /api/auth/signup` and `POST /api/auth/login` do not require a bearer. Sign-up takes email, password and optional profile. Login takes email and password. Logout is `POST /api/auth/logout`. All user data and MCP operations require the bearer. Use `GET /api/state`, `GET /api/profile`, `PATCH /api/profile`, `GET /api/restaurants`, `GET /api/restaurants/R004/menu`, `GET|POST|DELETE /api/cart`, `POST /api/orders/preview`, `GET|POST /api/orders`, `GET /api/orders/:id` and `POST /api/orders/:id/cancel`. `POST /api/tools/:name` accepts the same argument object as MCP. `POST /api/chat` takes `{"message":"make it two","stream":true}` for NDJSON. `GET /api/events` sends server-sent order events. Use a same-origin frontend or a server-side client; browser origins are checked.

## Hosting

The public app runs on **Cloudflare Workers with D1**. The browser loads the built React assets. `worker.mjs` sends `/api/*` and `/mcp` requests to `server/api.mjs`. The D1 binding named `DB` stores accounts, sessions, carts and simulated orders. The Worker creates missing tables and the unique email index on first use. A new deployment does not need to recreate the data.

The local and production entry points share the same commerce rules, planner and MCP tools. The local entry point uses Node and a SQLite file. The Cloudflare entry point uses Web Requests and D1 instead of a local disk.

To reproduce this setup, connect the repository in Workers & Pages, keep the project root at the repository root, use build command `npm run build` and deploy command `npx wrangler deploy`. The configuration is in `wrangler.jsonc`. Check that the Worker has a D1 binding named `DB`. If deploying to an existing database, verify the binding before deploying. Use the production hostname, not a preview wildcard or an alternate demo path, for remote checks.

## AI usage log

- ChatGPT assisted with interpreting the supplied brief, authoring the React UI, server, planner, checkout state machine, adapters, tests, documentation and deployment templates. Image generation assisted with the mascot, food and cart artwork. The supplied catalogue, IDs, profile expectations and sample prompts were used for testing.
- The development process used failing checks and manual interface review to refine swaps, restrictions across edits, preview isolation, typo handling and reporting. The intent answer key is not imported by the running service. No API key is required and no third-party LLM is called during ordering.
- Before submission, the entrant should review, modify where appropriate, rerun the tests and describe their own contributions and actual deployment accurately. This file does not assert authorship or certify competition eligibility.
