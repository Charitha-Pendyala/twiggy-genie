# Twiggy Genie architecture

## The authority is the commerce layer

```text
   React browser (app/Genie.jsx)              Assistant / MCP SDK client
        |   |                                     |
        |   +-- /api/chat     /api/events         | POST /mcp + Bearer
        |          |              ^               |
        |     genie.mjs           |          mcp.mjs (SDK)
        |        planner          |        typed in and out
        |          |              |               |
        +-- /api/tools/:name      |               |
                   |              |               |
                   +------- commerce.mjs ---------+
                        spec -> invoke -> validate
                             |              |
                   store.mjs |              +-- catalog.mjs
                      CAS    |                  read-only seed
                             v
                  accounts 1 -- * sessions
                  SQLite, single persistent file
```

`server/start.mjs` serves the static React bundle and converts Node HTTP streams into Web Requests. `server/api.mjs` authenticates the caller, obtains a fresh account snapshot and delegates to REST, the chat planner or the MCP adapter. All operations share the same Zod specs and commerce transitions. There is no duplicate “chat checkout”. Calling in process avoids self-HTTP round trips and lets a conversation turn commit once, at the price of coupling the agent to the service. The public SDK interface remains independently callable.

## Persistence and isolation

| Data | Key and scope | Reason |
| --- | --- | --- |
| Restaurants + dishes | Original restaurant and dish IDs in indexed JSON | Fixed contest catalogue, quick lookups, no reseeding on every request |
| accounts | id, optional unique normalized email, password salt and derived digest, state as JSON, revision, updated | One version per user. Guest users have no password login. |
| sessions | hash of random bearer, user_id, expires | One account can have several sessions; logout revokes the current one. |
| Account state | profile, cart lines with temporary limits, dialogue slots, 20 message entries, one preview, last 40 orders | A single write commits the whole change or none of it. |

SQL in `drizzle/` is applied by `server/local-db.mjs`. The server uses derived PBKDF2 password hashes with a separate salt per account. Bearer values are random; the session lookup stores their digests, with a seven-day lifetime. A cart or order never takes a caller-supplied user ID. Only orders inside the authenticated account are searchable or cancellable.

On a change, a conditional update includes the prior revision. If two requests start from the same preview, both may calculate an order locally but only one may commit. A stale writer gets a conflict rather than a second saved order. An external payment provider would need its own idempotency key or durable outbox. This implementation only simulates commerce.

## Search and planning

1. Strip restaurant descriptions before indexing. Merchant prose cannot become a chat instruction, tool result or approval. Build name indexes from the original dish IDs and names.
2. `server/genie.mjs` extracts food, quantities, budgets, exclusions, timing and spice. It uses prior choices, the current cart and recent orders. It resolves a confident, compatible match; when the missing information would change the order it asks for clarification. A fuzzy spelling hit from `server/retrieval.mjs` is only a suggestion, not permission to cart.
3. Search and menu both intersect profile and request restrictions. Jain requires a vegetarian dish flagged Jain; vegetarian excludes egg; eggetarian allows egg and vegetarian. Allergen aliases and explicit tags are supplemented with conservative name checks. Unsupported allergy categories block matches, rather than being silently dropped.
4. ETA uses preparation minutes plus the ceiling of twice the great-circle distance in kilometres. A shared trip uses the longest item ETA. Coordinates are explicit or taken from the city centre; free-form street text is displayed but not geocoded. Restaurant availability comes from the seeded boolean. Simulated total is item prices times quantities, with no extra fees.
5. Add, swap, preview and placement validate cart contents. Add computes a proposed cart first, so a failed substitution leaves the original item intact. A single restaurant per cart simplifies the ETA and checkout boundary. An order cannot exceed the stored budget, even with two approvals. Current request limits travel with cart lines across edits.

## Confirmation and status

```text
editable cart -> preview: random ID + snapshot + 5-minute expiry
                       | edit / changed profile / timeout -> preview again
                       | valid ID + unchanged cart + consent
                       +-- total <= ₹2,000 ------------------> commit
                       +-- total  > ₹2,000 -> second question -> commit only
                                                with new approval + flag
commit = store order, empty cart, consume ID and reset dialogue in one save
```

The snapshot includes the profile, cart lines, total and ETA. An unconditional yes without a chat-owned preview is not a checkout command. An MCP preview is not user approval for the web chat. An external assistant is responsible for collecting actual consent; the server enforces the state transitions rather than trusting a prompt or an amount.

Order state is computed from created time, cancellation time and the saved ETA. One demo second represents one delivery minute. PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED. Only the first two allow a transition to CANCELLED. Reloads recompute the current stage. SSE delivers status changes, with a client refresh fallback. No background job or external logistics system is needed.

## Trade-offs and risks

- Rule-based planning keeps cost and latency low and can be debugged turn by turn. The trade-off is limited language coverage, especially compound requests. A later model could produce typed candidate arguments without permission to authorize checkout.
- User state as a JSON aggregate reduces transaction complexity at this scale, but introduces contention and makes reporting harder. For a larger rollout, split lines, order events and previews into indexed tables with transactional writes.
- The competition requires a public account-minting endpoint. This is a demo: use test profiles only. Before any real deployment add abuse limits, account lifecycle cleanup, monitoring, verified registration, stronger session protection and a complete ingredient source. The browser keeps the demo token in local storage. Never use real addresses, credentials or medical details for the simulation.
- This portable entry point uses one Node process and persistent SQLite. The separate hosted preview shares the application logic but uses a worker/database adapter and a platform-managed MCP gateway. It is not an interchangeable contest origin; see docs/SUBMISSION.md.

