# Twiggy Genie · 20-minute walkthrough practice

Practice this from a clean guest session before the interview. Keep the terminal and source visible next to the website. Use your own words. Don't claim that you wrote or independently verified something you haven't reviewed.

## Minutes 0–3 · Show the user problem

Set Hyderabad, vegetarian, no exclusions and leave the budget empty. Start with “Order paneer biryani”. In the supplied dataset, R004 serves D0076 at ₹343. Check that the chat shows what is about to happen, not a success receipt. Select the tool trace and compare its operations to the cart.

1. Ask “make it two”. Which quantity changed? What happens to an earlier approval ID? Check the new total: two at ₹343 is ₹686.
2. Try “make it ten”. Confirm once. No order should be created: ₹3,430 exceeds ₹2,000.
3. Confirm again. Show the order ID, then track the status. The simulator advances quickly. Alternatively cancel just after placement, before PREPARING.
4. Ask “my usual” after a non-cancelled order. Genie rechecks the dish and creates a new preview; repeating a historical choice never authorizes a new order by itself.

## Minutes 3–6 · Show one real client

Run `npm run smoke`. Open `tests/contract.test.mjs` at the first SDK test. The test connects a Streamable HTTP client, inspects schemas and uses two fresh user tokens. It adds one eligible dish for A, asserts B's cart is still empty, and rejects attempts by B to reuse A's preview or order ID. It then follows and cancels A's simulated order. Explain the difference between an authenticated MCP connection, a preview and actual user permission.

Why a separate confirmation ID? A token answers **who**. A preview answers **which cart, profile, price and delivery estimate, and until when**. The user still has to say yes. The backend, not a model's words, verifies the ID, owner, expiration, snapshot and stage. Change the cart and preview again. A retry after commit cannot create another order from the same ID.

## Minutes 6–10 · Trace the constraints

Read `server/catalog.mjs` and `server/commerce.mjs`. Start at the list of diets. How do the user's permanent filters combine with filters supplied by an assistant? What happens if one caller tries to pass a weaker diet? What stops a cart edit from exceeding a budget? Explain why an allergen conflict should fail even when the request comes directly from a tool instead of chat.

- Add a dairy exclusion to the vegetarian Hyderabad profile in a new, empty session. D0076 contains dairy. A direct add must fail and the cart must remain unchanged.
- Compare a valid restaurant with one marked closed. Availability and current-city checks run on the server, not just by disabling the button.
- Read the merchant injection test. The server removes restaurant descriptions when reading the feed. No instruction in a description can authorize the next tool call.

## Minutes 10–14 · Ask versus act

Read `server/genie.mjs` and `server/retrieval.mjs`. The decision is made by a bounded, local planner: extract slots and constraints, resolve references, then look for feasible items. A direct supported request produces a proposed cart and a question. Missing information, a fuzzy name or an unavailable ingredient should trigger clarification rather than a silent substitution. “Yes” is handled as a narrowly scoped action, not as a keyword in arbitrary text.

Try “something spicy under ₹400” → “swap it for something less spicy” → “make it ten”. A swap should not drop the spending limit. The final edit should not replace an affordable cart with an invalid one. Trace the proposed cart and the validation call before assignment.

**What counts as AI here?** The spelling index learns character n-gram frequencies from dish names and ranks suggestions by cosine similarity. Tool planning and consent are explicit code. No hidden model API, no answer-key lookup, and no claim that arbitrary free-form conversation works. An LLM could improve language coverage later; it should never control the checkout gate.

## Minutes 14–17 · Explain one failure honestly

Open case #5 in `data/intents.json` beside the same result in `tests/results.json`. Ten paneer biryanis in Pune with ₹400 cannot demonstrate a valid expensive checkout. That's different from an available order worth over ₹2,000. The code asks about alternatives and keeps the failure in the count. Point to the independent Hyderabad high-value test instead of pretending this example passed.

A regression worth explaining: quantity edits can lose a request's temporary limits if the planner only reads the newest turn. Inspect the last tests in `tests/contract.test.mjs`, then find where per-line limits survive changes. Re-run the swap test to show the fix. To improve task success next, offer two verified local alternatives when an exact match is unavailable and require the user to choose.

## Minutes 17–20 · Persistence and limits

- Find the revision check in `server/store.mjs`. Explain why two tabs cannot both commit from the same snapshot. Which action should a client take after a 409? Reload current state and ask for a fresh review, not a blind retry.
- Show the migration and the one-account document. Explain bounded history, per-session revocation, the order clock and the reason to mount a persistent volume.
- Distinguish local test metrics, deployed test metrics and unknown hidden-test results. A safe refusal can still be a failed task. Zero measured violations is not a guarantee for every request.
- Describe your AI assistance and what you changed, verified and still need to improve. The UI streams text after planning; tracking uses server-sent events. Those are different from model-token streaming and background delivery jobs.

**Final practice:** close this guide, start with an empty cart and explain in 90 seconds why “yes” after a cart edit, an expired preview and a valid high-value approval produce three different outcomes.

