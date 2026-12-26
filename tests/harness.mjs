import { api } from "../server/api.mjs";
import { database } from "../server/local-db.mjs";
export function setup(base = process.env.BASE_URL) {
  const db = base ? null : database();
  const url = base || "http://localhost";
  const send = (source, opts) =>
    db ? api(new Request(source, opts), db) : fetch(source, opts);
  const request = (path, token, method = "GET", body) =>
    send(new URL(path, url), {
      method,
      headers: {
        ...(token ? { Authorization: "Bearer " + token } : {}),
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  async function run(path, token, method, body) {
    const response = await request(path, token, method, body);
    const v = await response.json();
    if (!response.ok)
      throw Object.assign(new Error(v.error), {
        status: response.status,
        code: v.code,
      });
    return v;
  }
  const token = async (p) =>
    (await run("/api/eval/token", null, "POST", p)).token;
  return { db, url, send, run, request, token, close: () => db?.close() };
}
