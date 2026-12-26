# Before you lock the two links

**Deadline from the supplied brief: Sunday, 27 December 2026, 11:59 PM IST. Keep the service available through 31 January 2027.** No link or form has been submitted by this project. Logs and test data here refer to a simulated system.

## What is already live?

[Open the public review demo](https://twiggy-genie-charitha.inspiringswan256.chatgpt.site). It uses a worker and D1 instead of the portable Node and SQLite entry point. It does not require a ChatGPT login for the page or the evaluation-token route. Only use fictional information. The managed Site reserves `/mcp` for its own authentication. An external bearer-only SDK client failed at that path. The demo's alternate `/api/mcp` works with Twiggy tokens. **Do not submit the managed Site URL as the evaluator's origin.** The portable build serves both paths without a platform sign-in.

## 1. Reproduce and understand

1. Unzip the source. In a terminal, enter the inner folder containing package.json. Use Node 24. Run `npm ci` then `npm run build` and `npm run smoke`. Start the app with `npm start`. Visit http://localhost:3000 in a fresh browser. Test the demo in [the walkthrough](WALKTHROUGH.md).
2. Read `server/commerce.mjs`, `server/genie.mjs`, `server/api.mjs` and `tests/contract.test.mjs`. Change one behaviour you can defend, add a test if appropriate, then reproduce the numbers. Review how the contest's solo and AI disclosure rules apply to your work. Never attest to code you did not review or understand.
3. Keep the files in the project root, including `README.md`, `ARCHITECTURE.md`, `.env.example`, `.gitignore`, `drizzle/` and `package-lock.json`. Do not upload the archive as a single file, node_modules, var/, build/, an actual .env or any credentials.

## 2. Create the public repository yourself

After confirming you are happy to publish this code and the contest data, create a **new empty public** repository in your GitHub account. Use a new repository created after the brief unlocked. Its remote must match your account, not a sample username. Review all files before pushing. The following assumes a new folder, a Git installation and an authenticated GitHub session on your computer.

```sh
git init -b main
git add .
git status --short
git diff --cached --stat
```

Inspect staged changes. Ensure no access tokens, passwords, private screenshots or SQLite files are tracked. After reviewing:

```sh
git commit -m "Build Twiggy Genie commerce, MCP server and chat with evals"
git remote add origin https://github.com/YOUR-USERNAME/twiggy-genie.git
git push -u origin main
```

## 3. Deploy this project as a separate HTTPS origin

Use a host you control that runs a persistent Node process plus writable disk. Avoid static-only hosting or a login wall. Build at the project root and use a single instance. The supplied `render.yaml` is an optional configuration **requesting a paid plan and disk**. It hasn't been provisioned or verified here. Confirm availability, cost and the required evaluation window yourself. No paid resources have been ordered.

| Setting | Value |
| --- | --- |
| Runtime | Node 24, one instance |
| Build | `npm ci && npm run build` |
| Start | `npm start` |
| Health check | `/api/health` |
| Persistent volume | e.g. `/var/data` writable by the application |
| DB_PATH | `/var/data/twiggy.sqlite` when using that volume |
| PORT | Use the port provided by the host; bind to 0.0.0.0 |
| Routing | Forward /, /api/* and /mcp without a forced platform login. Preserve Authorization, the original host, HTTPS scheme, POST bodies, NDJSON and SSE. |

If using the included Dockerfile, mount a writable persistent volume at `/app/var` instead. It expects `/app/var/twiggy.sqlite` by default. The Node server runs as a non-root account. Make the mounted path writable by that account. Do not configure an anonymous web sign-in proxy in front of the evaluator endpoint. Only simulated account creation is public; carts and orders require a fresh token.

## 4. Verify the final origin before submitting

```sh
npm run check-live -- https://YOUR-ACTUAL-DEPLOYED-HOST
```

Do **not** include /mcp in the base URL. Do not use the optional demo flag for this check. The script probes the page, static assets, minting test users, the actual SDK at `/mcp`, authorization, checkout and 40 intents. The summary is printed at the end. A passing run does not imply a perfect score; review failures, response times and expected outcomes. The API harness does not exercise every UI action. Open the same origin in an incognito window, send a message, edit the cart, approve, refresh and track the order. Verify a new guest cannot see it. Check the service continues to respond after a restart.

Finally, record the actual app URL in README, verify that the public GitHub link opens without a login, keep the host active for the entire required period, and only then paste the two origins into the contest. A failed health check, redirect, authentication wall, wrong path, stale deployment or missing volume needs attention **before** locking the links.

## Suggested three-line project description

Adapt this to match the version you actually reviewed and deployed. It is under 600 characters.

Twiggy Genie searches 3,000 dishes across six cities and lets users edit, confirm and track simulated orders in chat or through eight MCP tools.  
React, Node.js and SQLite share a rule-based ordering agent and checkout checks for diets, allergens, budgets and a second approval above ₹2,000.  
Next, I’d improve how Genie suggests alternatives when a dish is unavailable and test more multilingual requests.

