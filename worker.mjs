// Free Cloudflare Worker entry point. The Node server still works unchanged.
// Workers Builds: npm run build. Deploy: npx wrangler deploy.
// Uses the same user isolation, confirmation logic and HTTP MCP handler as Node.
import { api } from "./server/api.mjs";

// Initial schema from the project's first SQL migration. The three statements
// are idempotent so concurrent cold starts never delete or replace user data.
const schema = [
  "CREATE TABLE IF NOT EXISTS `accounts` ( `id` text PRIMARY KEY NOT NULL, `email` text, `salt` text, `digest` text, `state` text NOT NULL, `revision` integer DEFAULT 0 NOT NULL, `updated` integer NOT NULL );",
  "CREATE UNIQUE INDEX IF NOT EXISTS `accounts_email_unique` ON `accounts` (`email`);",
  "CREATE TABLE IF NOT EXISTS `sessions` ( `hash` text PRIMARY KEY NOT NULL, `user_id` text NOT NULL, `expires` integer NOT NULL, FOREIGN KEY (`user_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE cascade );"
];
let ready = false;

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path !== "/mcp" && path !== "/mcp/" && !path.startsWith("/api/"))
      return env.ASSETS.fetch(request);
    if (!ready) {
      try {
        for (const sql of schema) await env.DB.prepare(sql).run();
        ready = true;
      } catch (error) {
        console.error("Database not ready. Check the DB binding.", error.name);
        return Response.json(
          { error: "Database unavailable. Retry shortly." },
          { status: 503, headers: { "Cache-Control": "no-store" } },
        );
      }
    }
    return api(request, env.DB);
  },
};
