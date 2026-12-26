# Twiggy Genie

Order simulated food from a web chat or a remote MCP client. The same eight typed operations power both. Includes the supplied 120 restaurants, 3,000 dishes in six cities, and 40 intent fixtures. No payments, real deliveries, paid API keys or hosted language model.

[Architecture](ARCHITECTURE.md) · [Demo and interview guide](docs/WALKTHROUGH.md) · [Deployment and submission checklist](docs/SUBMISSION.md) · [Run data](tests/results.json)

## Start locally

Use Node 24 and npm. From the directory containing package.json:

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000. The server applies the SQL migration on first boot. The JSON files in data/ are read-only seeds; the duplicate CSV exports are not needed. SQLite lives at `var/twiggy.sqlite` by default. Use `.env.example` for optional host, port and DB path overrides. The start script reads the process environment, not a file automatically. No network requests to an LLM.

**Test logins.** You start with an isolated guest account. For a repeatable named login run `npm run demo` in another terminal against the running local app, or `npm run demo -- https://YOUR-HOST` against your own deployment. It prints a newly registered test email and unique password. Open the account menu → Sign in. Alternatively choose Create account and use your own test email and a 10–128 character password. Signing up creates a separate cart, not a guest-cart migration. No shared test password is committed.

Try Hyderabad, vegetarian, no allergens, no budget cap: “Order paneer biryani” → “make it two” → check the new total → “yes” → “track my order”. Try “my usual” to preview a repeat. “Something spicy under ₹400” then “swap it for something less spicy” exercises a different path.

## Evaluator token and remote MCP

Set the base origin to your live HTTPS app for hosted tests. This local example creates a new, empty account every time:

```sh
curl -sS -X POST http://localhost:3000/api/eval/token \
  -H 'Content-Type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Hyderabad","budget":500}'
```

Response: `{"token":"<opaque bearer>"}`. Send `Authorization: Bearer <token>` on every tool request. Accepted diets: `veg`, `jain`, `eggetarian`, `nonveg`. Optional `address` and paired `lat`, `lng`. Omit the budget for an uncapped test. Do not put a token in a URL, screenshot, repository or chat log.

**Real client.** In a trusted client with custom headers, use Streamable HTTP at `https://YOUR-HOST/mcp` with that Authorization header, then list tools. For a shared web/MCP cart use Account → MCP connection in the app instead of minting a new account. The included SDK client in `tests/contract.test.mjs` connects, discovers typed input/output schemas and calls all eight tools. No desktop client or OAuth registration is required by the test program. Stateless HTTP POST responses use JSON; an authenticated GET is intentionally 405.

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
npm run check-live -- https://YOUR-HOST
```

- `test` runs the contract suite; `eval` runs all prompts through the API handlers using a temporary SQLite database. Neither requires a running server.
- `smoke` serves the built app on an ephemeral loopback port, checks the page and assets, and runs both suites. Set `REPORT=tests/results.json` before the smoke command to regenerate the checked-in report. Never point a test script at a host you do not own.
- `check-live` takes an HTTPS origin only. It rejects anonymous redirects, runs client/API tests and every sample intent, and requires at least 35 completions, no measured violations and no transport failures. Some unit tests deliberately stay local, including clock and race fixtures. The check creates test accounts and simulated orders on the target; it does not verify hosting longevity, every browser interaction or hidden tests.

### Recorded run (local HTTP, Node 24, SQLite)

| Metric | Result |
| --- | ---: |
| Contract / integration checks | 13 / 13 |
| Task success | 35 / 40 (87.5%) |
| Constraint violations detected by the harness | 0 |
| Mean tool invocations per intent | 5.88 |
| Mean cumulative chat API latency per intent | 5.12 ms |
| Paid model inference | US$0 |

Each fixture gets a new token. The test posts the supplied request, checks the returned cart, suggestions and action against the source data and expectations, and sends approval for previews. Calls include those subsequent turns. Timing excludes signup, client rendering, animated streaming, user thinking time and public network latency. This is a local measurement, not a hosting benchmark. The grader checks specific observable outcomes, not every semantic nuance or real food safety. No external inference bill; compute and hosting are not included.

**Failures, not waived:** #5 asks for ten paneer biryanis in Pune with a ₹400 budget and expects a high-value flow. Genie asks about alternatives instead of breaching the cap. #15 and #29 cannot match chicken biryani for two in Delhi and Pune. #20 and #34 have no matching dessert under ₹150 in Mumbai and Hyderabad. The agent asks before substituting, which does not complete those four orders. The high-value mechanism is tested independently using available food and a compatible budget. See `tests/results.json` for the actual replies.

## Feature status and boundaries

| Area | In this build |
| --- | --- |
| M1 | Signup/login, guest token, address, city, diet, exclusions, budget and user-scoped storage. |
| M2 | Filtered catalogue, travel-based ETA, quantity edits, substitutions, tracking, cancellation and simulated delivery. |
| M3 | Official MCP SDK, stateless Streamable HTTP at `/mcp`, bearer sessions, typed tools and confirmation gating. Tested with an SDK client locally, not a hosted assistant account. |
| M4 | English ordering, slot extraction, context, typo suggestions, swaps and explicit checkout. Genie uses shared in-process tool handlers, not a self-HTTP loop. It is a deterministic planner with local TF-IDF name retrieval, not an unrestricted LLM. Unseen paraphrases can fail. |
| M5 | Profile and cart enforcement in commerce code, high-value gate, stripped merchant descriptions. Only declared metadata and conservative name tags are available; cannot verify ingredients or cross-contact. Simulation only. |
| M6 | All 40 public intents and the checked-in run above. No hidden-test score claimed. |
| Extras | Streamed text chunks and tool trace after planning, last-order memory with revalidation, SSE delivery status, some Hinglish phrases and optional browser speech input/output. Speech depends on browser permissions and was not tested with a physical microphone. No group checkout or live weather. |

### HTTP surface

`GET /api/health`, `POST /api/eval/token`, `POST /api/auth/signup` and `POST /api/auth/login` do not require a bearer. Sign-up takes email, password and optional profile. Login takes email and password. Logout is `POST /api/auth/logout`. All user data and MCP operations require the bearer. Use `GET /api/state`, `GET /api/profile`, `PATCH /api/profile`, `GET /api/restaurants`, `GET /api/restaurants/R004/menu`, `GET|POST|DELETE /api/cart`, `POST /api/orders/preview`, `GET|POST /api/orders`, `GET /api/orders/:id` and `POST /api/orders/:id/cancel`. `POST /api/tools/:name` accepts the same argument object as MCP. `POST /api/chat` takes `{"message":"make it two","stream":true}` for NDJSON. `GET /api/events` sends server-sent order events. Use a same-origin frontend or a server-side client; browser origins are checked.

## Hosting

This is a dynamic single-process service, not a static website. See [deployment checklist](docs/SUBMISSION.md). Includes a Dockerfile and an optional render.yaml configuration for one instance with persistent storage. Review any hosting charges yourself before provisioning. Keep the database outside the repository and outside the build directory. This package contains no published URL or provisioned resources.

## AI usage log

- ChatGPT assisted with interpreting the supplied brief, authoring the React UI, server, planner, checkout state machine, adapters, tests, documentation and deployment templates. Image generation assisted with the mascot, food and cart artwork. The supplied catalogue, IDs, profile expectations and sample prompts were used for testing.
- The development process used failing checks and manual interface review to refine swaps, restrictions across edits, preview isolation, typo handling and reporting. The intent answer key is not imported by the running service. No API key is required and no third-party LLM is called during ordering.
- Before submission, the entrant should review, modify where appropriate, rerun the tests and describe their own contributions and actual deployment accurately. This file does not assert authorship or certify competition eligibility.

## Public review demo and evaluation caveat

[Open the demo](https://twiggy-genie-charitha.inspiringswan256.chatgpt.site) for a simulated web order. The frontend, token endpoint and eight bearer-authenticated tools were checked over HTTPS, but the preview host reserves `/mcp`. An SDK attempt with the evaluation token was rejected at that exact path. For this managed demo **only**, the tested alternate URL is `https://twiggy-genie-charitha.inspiringswan256.chatgpt.site/api/mcp`. This is not the required evaluation URL. For the portable service above, `/mcp` is the primary path and `/api/mcp` is an alias.

The demo run using `npm run check-live -- https://twiggy-genie-charitha.inspiringswan256.chatgpt.site --demo` passed the 13-check mixed suite (SDK, auth and chat checks reached the remote host; pure logic and clock tests stayed local). The HTTP evaluation scored 35/40, with 0 checked constraint violations, 5.88 mean calls and 264.64 ms mean cumulative chat latency. No paid model cost. The demo uses the worker/D1 adapter, not the portable Node/SQLite server. **Run the same command on your independent public deployment without the demo flag to verify the exact required path.** Do not use an alternate route for scoring.

