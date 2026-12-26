// Issue a disposable login on a demo deployment that you control.
import { randomUUID } from "node:crypto";
const url = new URL(process.argv[2] || "http://localhost:3000");
if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname))
  throw new Error("Use HTTPS outside localhost");
const credentials = {
  email: "tester-" + randomUUID() + "@example.test",
  password: randomUUID()
};
const result = await fetch(new URL("/api/auth/signup", url), {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ ...credentials, profile: { city: "Hyderabad", diet: "veg", allergens: [] } }),
  redirect: "error"
});
if (!result.ok) throw Error("Demo signup failed with HTTP " + result.status);
const { token } = await result.json();
await fetch(new URL("/api/auth/logout",url),{method:"POST",headers:{Authorization:"Bearer "+token},redirect:"error"});
console.log("Sign in at", url.origin, "with this new test account. Do not commit these details.");
console.log("Email:", credentials.email);
console.log("Password:", credentials.password);
