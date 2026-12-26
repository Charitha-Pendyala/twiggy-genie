import { z } from "zod";
import { profile, check, Problem, cities } from "./catalog.mjs";
import { spec, invoke, validate } from "./commerce.mjs";
import { issue, authorize, view } from "./store.mjs";
import { respond } from "./genie.mjs";
import { mcp } from "./mcp.mjs";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
function json(body, status = 200, extra = {}) {
  return Response.json(body, { status, headers: { ...headers, ...extra } });
}
async function bodyOf(req) {
  check(
    !Number(req.headers.get("content-length")) ||
      Number(req.headers.get("content-length")) <= 32768,
    "SIZE",
    "Request too large",
    413,
  );
  const raw = await req.text();
  check(raw.length <= 32768, "SIZE", "Request too large", 413);
  try {
    return z.record(z.unknown()).parse(JSON.parse(raw || "{}"));
  } catch {
    throw new Problem("JSON", "Expected a JSON object.");
  }
}
async function* streaming(account, message) {
  const result = respond(account.state, message);
  await account.save();
  for (const name of result.trace) yield { tool: name };
  for (const token of result.text.match(/.{1,16}(?:\s|$)|\S+\s*/gu) || []) {
    yield { delta: token };
    await new Promise((resolve) => setTimeout(resolve, 17));
  }
  yield { reply: result, state: view(account) };
}
function stream(account, message) {
  const it = streaming(account, message);
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      async pull(controller) {
        try {
          const frame = await it.next();
          if (frame.done) {
            controller.close();
            return;
          }
          controller.enqueue(
            encoder.encode(JSON.stringify(frame.value) + "\n"),
          );
        } catch (e) {
          controller.enqueue(
            encoder.encode(
              JSON.stringify({
                error:
                  e instanceof Problem
                    ? e.message
                    : "Could not complete the chat. Refresh and retry.",
              }) + "\n",
            ),
          );
          controller.close();
        }
      },
      cancel() {
        return it.return();
      },
    }),
    {
      headers: {
        ...headers,
        "content-type": "application/x-ndjson; charset=utf-8",
      },
    },
  );
}
const endpoints = {
  "GET /api/restaurants": "search_restaurants",
  "GET /api/cart": "view_cart",
  "POST /api/cart": "add_to_cart",
  "POST /api/orders/preview": "preview_order",
  "POST /api/orders": "place_order",
};
function queryParams(url) {
  const out = {};
  for (const [k, v] of url.searchParams) {
    if (["allergens", "exclude_allergens"].includes(k))
      out[k] = v.split(",").filter(Boolean);
    else if (/^(true|false)$/.test(v)) out[k] = v === "true";
    else if (/^\d+(\.\d+)?$/.test(v)) out[k] = Number(v);
    else out[k] = v;
  }
  return out;
}
async function route(request, db) {
  const url = new URL(request.url),
    path = url.pathname.replace(/\/$/, ""),
    method = request.method;
  const key = method + " " + path;
  if (path === "/api/health") return json({ ok: true, cities });
  const origin = request.headers.get("origin");
  if (origin)
    check(
      origin === url.origin,
      "ORIGIN",
      "Cross-site writes are not supported.",
      403,
    );
  if (
    [
      "POST /api/eval/token",
      "POST /api/auth/signup",
      "POST /api/auth/login",
    ].includes(key)
  ) {
    const body = await bodyOf(request);
    const kind = path.split("/").pop();
    return json(await issue(db, kind, body));
  }
  const account = await authorize(db, request);
  if (path === "/mcp" || path === "/api/mcp") {
    if (method !== "POST")
      return json({ error: "Stateless MCP: use POST" }, 405, { Allow: "POST" });
    return await mcp(request, account);
  }
  const s = account.state;
  const body = method === "GET" ? queryParams(url) : await bodyOf(request);
  if (key === "POST /api/auth/logout") {
    await db
      .prepare("DELETE FROM sessions WHERE hash=?")
      .bind(account.key)
      .run();
    return json({ ok: true });
  }
  if (key === "GET /api/state" || key === "GET /api/orders")
    return json(
      key.endsWith("/orders")
        ? { orders: view(account).orders }
        : view(account),
    );
  if (key === "GET /api/profile") return json(s.profile);
  if (key === "PATCH /api/profile" || key === "PUT /api/profile") {
    if (body.budget === null) body.budget = undefined;
    if (body.lat === null) body.lat = undefined;
    if (body.lng === null) body.lng = undefined;
    const p = profile({
      ...s.profile,
      ...body,
      ...(body.city && body.city !== s.profile.city && !("lat" in body)
        ? { lat: undefined, lng: undefined }
        : {}),
    });
    const test = { ...s, profile: p };
    if (body.clear_cart === true) test.items = [];
    validate(test);
    s.profile = p;
    s.items = test.items;
    s.preview = null;
    s.dialog = {};
    await account.save();
    return json(view(account));
  }
  if (key === "POST /api/chat") {
    const message = z.string().trim().min(1).max(500).parse(body.message);
    if (body.stream === true) return stream(account, message);
    const reply = respond(s, message);
    await account.save();
    return json({ reply, state: view(account) });
  }
  if (key === "DELETE /api/chat") {
    s.messages = [];
    s.preview = null;
    s.dialog = {};
    await account.save();
    return json(view(account));
  }
  if (key === "DELETE /api/cart") {
    s.items = [];
    s.preview = null;
    s.dialog = {};
    await account.save();
    return json(view(account));
  }
  if (key === "GET /api/events") {
    const enc = new TextEncoder(),
      id = s.orders[0]?.order_id;
    check(id, "NOT_FOUND", "No orders yet.", 404);
    let stopped = false,
      previous = "";
    return new Response(
      new ReadableStream({
        async pull(controller) {
          if (stopped) return controller.close();
          try {
            const a = previous ? await authorize(db, request) : account;
            const o = invoke(a.state, "track_order", { order_id: id });
            if (o.status !== previous) {
              previous = o.status;
              controller.enqueue(
                enc.encode(
                  "event: status\ndata: " + JSON.stringify(o) + "\n\n",
                ),
              );
            }
            if (["CANCELLED", "DELIVERED"].includes(o.status))
              return controller.close();
            await new Promise((resolve) => setTimeout(resolve, 1800));
          } catch {
            controller.close();
          }
        },
        cancel() {
          stopped = true;
        },
      }),
      { headers: { ...headers, "Content-Type": "text/event-stream" } },
    );
  }
  let name = endpoints[key] || path.match(/^\/api\/tools\/([a-z_]+)$/)?.[1];
  const menu = path.match(/^\/api\/restaurants\/(R\d{3})\/menu$/);
  if (menu && method === "GET") {
    name = "get_menu";
    body.restaurant_id = menu[1];
  }
  const tracking = path.match(/^\/api\/orders\/([^/]+)(\/cancel)?$/);
  if (tracking && method === (tracking[2] ? "POST" : "GET")) {
    name = tracking[2] ? "cancel_order" : "track_order";
    body.order_id = tracking[1];
  }
  check(
    name && Object.hasOwn(spec, name),
    "NOT_FOUND",
    "Route not found.",
    404,
  );
  check(
    method === "POST" ||
      (method === "GET" &&
        ["view_cart", "track_order", "search_restaurants", "get_menu"].includes(
          name,
        )),
    "METHOD",
    "Use POST.",
    405,
  );
  const result = invoke(s, name, body);
  await account.save();
  return json(result);
}
export async function api(request, db) {
  try {
    return await route(request, db);
  } catch (e) {
    if (e instanceof z.ZodError)
      return json(
        {
          error: e.issues
            .map((i) => i.path.join(".") + ": " + i.message)
            .join("; "),
          code: "INPUT",
        },
        400,
      );
    if (e instanceof Problem)
      return json(
        { error: e.message, code: e.code },
        e.status,
        e.status === 401 ? { "WWW-Authenticate": "Bearer" } : {},
      );
    console.error("API failure:", e.name, e.message?.slice(0, 120));
    return json(
      { error: "Service temporarily unavailable.", code: "INTERNAL" },
      500,
    );
  }
}
