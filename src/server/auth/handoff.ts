/**
 * proxy.ts already checks the login on every request. Instead of asking
 * Supabase a second time, it hands the result to the page in a header that
 * only our server can sign. A header sent by the browser is thrown away.
 *
 * Used by proxy.ts too, so it sticks to Web Crypto and plain process.env.
 */

export const HANDOFF_HEADER = "x-life-os-user";

/** Long enough for one request, too short to reuse. */
const MAX_AGE_MS = 30_000;

export interface HandedUser {
  id: string;
  email: string | null;
  /** From Google, when the user logged in with it. */
  name: string | null;
}

/** The parts of a Supabase login we keep. */
export function userFromClaims(claims: {
  sub?: string;
  email?: string;
  user_metadata?: unknown;
}): HandedUser | null {
  if (!claims.sub) return null;
  const metadata = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const name = metadata.full_name ?? metadata.name;
  return {
    id: claims.sub,
    email: claims.email ?? null,
    name: typeof name === "string" && name.trim() ? name.trim() : null,
  };
}

let keyPromise: Promise<CryptoKey | null> | undefined;

/**
 * Made from the database address, which only the server has, so there is no
 * new setting to add. Changing the database password changes the key.
 */
function signingKey(): Promise<CryptoKey | null> {
  keyPromise ??= (async () => {
    const secret = process.env.DATABASE_URL;
    if (!secret) return null;
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(`life-os handoff:${secret}`),
    );
    return crypto.subtle.importKey(
      "raw",
      bytes,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"],
    );
  })();
  return keyPromise;
}

export async function signHandoff(user: HandedUser): Promise<string | null> {
  const key = await signingKey();
  if (!key) return null;
  const body = toBase64Url(
    new TextEncoder().encode(JSON.stringify({ ...user, at: Date.now() })),
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(body),
  );
  return `${body}.${toBase64Url(new Uint8Array(signature))}`;
}

/** The user proxy.ts checked, or null if the header is missing or wrong. */
export async function readHandoff(
  value: string | null,
): Promise<HandedUser | null> {
  if (!value) return null;
  const key = await signingKey();
  const [body, signature] = value.split(".");
  if (!key || !body || !signature) return null;

  try {
    const isGenuine = await crypto.subtle.verify(
      "HMAC",
      key,
      fromBase64Url(signature),
      new TextEncoder().encode(body),
    );
    if (!isGenuine) return null;
    const data = JSON.parse(new TextDecoder().decode(fromBase64Url(body)));
    const age = Date.now() - Number(data.at);
    if (!(age >= 0 && age < MAX_AGE_MS) || typeof data.id !== "string") {
      return null;
    }
    return { id: data.id, email: data.email ?? null, name: data.name ?? null };
  } catch {
    return null;
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const plain = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(plain, (char) => char.charCodeAt(0));
}
