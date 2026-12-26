import { z } from "zod";
import { profile, uid, check } from "./catalog.mjs";
import { fresh, cart, status } from "./commerce.mjs";
const encode = (s) => new TextEncoder().encode(s);
const hex = (buf) =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
const hash = async (s) => hex(await crypto.subtle.digest("SHA-256", encode(s)));
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
async function derive(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: encode(salt),
        iterations: 100000,
        hash: "SHA-256",
      },
      key,
      256,
    ),
  );
}
function equal(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
const credentials = z.object({
  email: z.string().trim().email().max(200).toLowerCase(),
  password: z.string().min(10).max(128),
});
export async function issue(db, kind, body) {
  let id = uid(),
    email = null,
    salt = null,
    digest = null;
  if (["login", "signup"].includes(kind)) {
    const fields = credentials.parse(body);
    email = fields.email;
    if (kind === "login") {
      const row = await db
        .prepare("SELECT id,salt,digest FROM accounts WHERE email=?")
        .bind(email)
        .first();
      const result = await derive(fields.password, row?.salt || random());
      check(
        row && equal(row.digest, result),
        "AUTH",
        "Incorrect email or password.",
        401,
      );
      id = row.id;
    } else {
      salt = random();
      digest = await derive(fields.password, salt);
    }
  }
  if (kind !== "login") {
    const state = fresh(profile(body.profile ?? body));
    const saved = await db
      .prepare(
        "INSERT INTO accounts (id,email,salt,digest,state,updated) VALUES(?,?,?,?,?,?) ON CONFLICT(email) DO NOTHING",
      )
      .bind(id, email, salt, digest, JSON.stringify(state), Date.now())
      .run();
    check(
      saved.meta.changes,
      "EXISTS",
      "Email already registered. Try signing in.",
      409,
    );
  }
  const token = random(),
    key = await hash(token);
  await db
    .prepare("INSERT INTO sessions(hash,user_id,expires) VALUES(?,?,?)")
    .bind(key, id, Date.now() + 7 * 86400000)
    .run();
  return { token };
}
export async function authorize(db, request) {
  const bearer = request.headers
    .get("authorization")
    ?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
  check(bearer, "AUTH", "A valid bearer token is required.", 401);
  const key = await hash(bearer);
  const row = await db
    .prepare(
      "SELECT a.id,a.email,a.revision,a.state FROM accounts a JOIN sessions b ON a.id=b.user_id WHERE b.hash=? AND b.expires>?",
    )
    .bind(key, Date.now())
    .first();
  check(row, "AUTH", "Session invalid or expired. Please sign in again.", 401);
  const state = JSON.parse(row.state);
  return {
    state,
    email: row.email,
    key,
    async save() {
      const next = JSON.stringify(state);
      if (next === row.state) return;
      // Only one request can commit a transition starting at this revision.
      const result = await db
        .prepare(
          "UPDATE accounts SET state=?,revision=revision+1,updated=? WHERE id=? AND revision=?",
        )
        .bind(next, Date.now(), row.id, row.revision)
        .run();
      check(
        result.meta.changes === 1,
        "CONFLICT",
        "Cart changed in another window. Refresh before retrying.",
        409,
      );
      row.state = next;
      row.revision++;
    },
  };
}
export function view(account) {
  const { profile, messages, orders, preview } = account.state;
  return {
    profile,
    email: account.email,
    cart: cart(account.state),
    messages,
    orders: orders.map((o) => status(o)),
    confirm: preview && preview.expires > Date.now() ? preview.stage : 0,
  };
}
