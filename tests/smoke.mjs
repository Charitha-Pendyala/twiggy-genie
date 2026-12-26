import { createApp } from "../server/start.mjs";
import { database } from "../server/local-db.mjs";
import { once } from "node:events";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";

let base = process.env.BASE_URL,
  db,
  server;
if (!base) {
  db = database();
  // Ephemeral loopback fixture only, not a development or preview server.
  server = createApp(db);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port;
}
async function run(file, args) {
  const p = spawn(process.execPath, [file, ...args], {
    stdio: "inherit",
    env: { ...process.env, BASE_URL: base },
  });
  const [exitCode] = await once(p, "exit");
  assert.equal(exitCode, 0, file);
}
try {
  const response = await fetch(base, { redirect: "manual" });
  assert.equal(
    response.status,
    200,
    "Expected anonymous access without redirect",
  );
  assert.match(await response.text(), /Twiggy Genie/);
  for (const asset of ["mascot.png", "bag.png", "food.png", "favicon.svg"])
    assert.equal(
      (await fetch(base + "/" + asset, { method: "HEAD" })).status,
      200,
    );
  await run("tests/contract.test.mjs", []);
  await run("tests/eval.mjs", []);
} finally {
  server?.close();
  db?.close();
}
