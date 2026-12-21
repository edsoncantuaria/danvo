import { getCookie, setCookie } from "hono/cookie";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { one, run } from "./db.js";
import type { UserRow } from "./db.js";

const hits = new Map<string, { n: number; until: number }>();
export function rateLimit(key: string, max: number): boolean {
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || cur.until < now) { hits.set(key, { n: 1, until: now + 60_000 }); return true; }
  cur.n += 1;
  return cur.n <= max;
}

export function hashPassword(pass: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pass, salt, 64).toString("hex")}`;
}
export function checkPassword(pass: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const calc = scryptSync(pass, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return calc.length === expected.length && timingSafeEqual(calc, expected);
}
export const tokenHash = (t: string): string => createHash("sha256").update(t).digest("hex");

export function currentUser(c: { req: { header: (n: string) => string | undefined } }): UserRow | undefined {
  const cookie = getCookie(c as never, "danvo_session");
  if (!cookie) return undefined;
  return one<UserRow>(
    "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?",
    tokenHash(cookie), Date.now(),
  );
}
export function startSession(c: never, userId: number): void {
  const token = randomBytes(32).toString("hex");
  run("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
    tokenHash(token), userId, Date.now() + 30 * 24 * 3600_000);
  setCookie(c, "danvo_session", token, {
    httpOnly: true, path: "/", maxAge: 30 * 24 * 3600, sameSite: "Lax", secure: isHttps(c as never),
  });
}
/** Cookie Secure quando o acesso chega por https (direto ou atrás de proxy). */
function isHttps(c: { req: { url: string; header: (n: string) => string | undefined } }): boolean {
  if (c.req.header("x-forwarded-proto") === "https") return true;
  return c.req.url.startsWith("https://") || (process.env.APP_URL ?? "").startsWith("https://");
}
export const publicUser = (u: UserRow) => ({ id: u.id, name: u.name, email: u.email, plan: u.plan });

