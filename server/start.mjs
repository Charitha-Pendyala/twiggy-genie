import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { Readable } from "node:stream";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { api } from "./api.mjs";
import { database } from "./local-db.mjs";

const types = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript; charset=utf-8",
  svg: "image/svg+xml",
  png: "image/png",
  woff2: "font/woff2",
};
export function createApp(db, dir = resolve("build")) {
  if (!existsSync(dir + "/index.html"))
    throw Error("Run npm run build before starting the HTTP server.");
  return createServer(async (req, res) => {
    try {
      const host = req.headers.host;
      const proto =
        req.headers["x-forwarded-proto"]?.split(",")[0].trim() === "https"
          ? "https"
          : "http";
      const u = new URL(req.url, proto + "://" + host);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      if (u.pathname.startsWith("/api/") || /^\/mcp\/?$/.test(u.pathname)) {
        const reader =
          req.method === "GET" || req.method === "HEAD"
            ? {}
            : { body: Readable.toWeb(req), duplex: "half" };
        const request = new Request(u, {
          method: req.method,
          headers: req.headers,
          ...reader,
        });
        const response = await api(request, db);
        res.writeHead(response.status, Object.fromEntries(response.headers));
        if (!response.body) return res.end();
        const stream = Readable.fromWeb(response.body);
        res.on("close", () => stream.destroy());
        stream.on("error", () => res.destroy());
        stream.pipe(res);
        return;
      }
      const file = u.pathname === "/" ? "index.html" : u.pathname.slice(1);
      if (
        !/^[\w.-]+\.(css|js|svg|png|woff2|html)$/.test(file) ||
        !existsSync(dir + "/" + file)
      ) {
        res.writeHead(404);
        return res.end("Not found");
      }
      res.setHeader("Content-Type", types[file.split(".").pop()]);
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
      );
      res.setHeader(
        "Cache-Control",
        file === "index.html" ? "no-cache" : "public, max-age=600",
      );
      res.end(readFileSync(dir + "/" + file));
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end("Internal error");
    }
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const path = resolve(process.env.DB_PATH || "var/twiggy.sqlite");
  mkdirSync(dirname(path), { recursive: true });
  const server = createApp(database(path));
  const port = Number(process.env.PORT || 3000);
  server.listen(port, process.env.HOST || "0.0.0.0", () =>
    console.log("Twiggy Genie listening on port " + port),
  );
}
