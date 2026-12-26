import { build } from "esbuild";
import { cpSync, rmSync, writeFileSync } from "node:fs";
rmSync("build", { recursive: true, force: true });
cpSync("public", "build", { recursive: true });
await build({
  entryPoints: { app: "app/client.jsx" },
  bundle: true,
  format: "esm",
  minify: true,
  outdir: "build",
  loader: { ".woff2": "file" },
  external: ["/food.png"],
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "external",
});
writeFileSync(
  "build/index.html",
  `<!doctype html>
<html lang="en-IN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#ffffff"><title>Twiggy Genie • Your food assistant</title>
<link rel="icon" href="/favicon.svg"><link rel="preload" as="image" href="/mascot.png"><link rel="stylesheet" href="/app.css">
</head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>`,
);
console.log("Built client in build/");
