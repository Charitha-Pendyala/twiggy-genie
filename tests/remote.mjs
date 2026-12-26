if (!process.argv[2]) {
  console.error("Usage: npm run check-live -- https://your-public-host");
  process.exit(1);
}
const origin = new URL(process.argv[2]);
if (
  origin.protocol !== "https:" ||
  origin.username ||
  origin.password ||
  origin.search ||
  origin.hash ||
  origin.pathname !== "/"
)
  throw Error("Use a public HTTPS origin only, with no path or credentials.");
if(process.argv[3] && process.argv[3] !== "--demo") throw Error("Expected --demo or no flag");
process.env.MCP_TEST_PATH = process.argv[3] === "--demo" ? "/api/mcp" : "/mcp";
console.log("Checking MCP at", origin.origin + process.env.MCP_TEST_PATH);
process.env.BASE_URL = origin.origin;
process.env.MIN_PASSED = "35";
await import("./smoke.mjs");
