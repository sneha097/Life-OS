import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

import type { RecoveryState } from "@/features/vault/recovery-state";
import { createSupabaseClient } from "@/server/auth/supabase";
import { serverEnv } from "@/server/env";

/**
 * Locker recovery by email, on the server's side.
 *
 * The browser makes a random recovery key that can open the locker. We keep it
 * sealed with VAULT_RECOVERY_SECRET, so the database alone, or someone who
 * steals a login, can't use it. It comes back out only to a person who has
 * just opened a link from their email.
 */

/** How long an email link counts as proof. */
const FRESH_FOR_SECONDS = 30 * 60;

/** Supabase writes one of these on a login from an email link. */
const EMAIL_LINK_METHODS = new Set(["otp", "magiclink"]);

export function isRecoveryAvailable(): boolean {
  return Boolean(serverEnv().VAULT_RECOVERY_SECRET);
}

/** What the locker screens show about recovery. */
export function recoveryState(hasRecovery: boolean): RecoveryState {
  if (!isRecoveryAvailable()) return "unavailable";
  return hasRecovery ? "on" : "off";
}

function secret(): Buffer {
  const value = serverEnv().VAULT_RECOVERY_SECRET;
  if (!value) throw new Error("VAULT_RECOVERY_SECRET is not set");
  return Buffer.from(value, "base64");
}

/** Tied to the user, so one person's sealed key can't open another's. */
export function sealRecoveryKey(userId: string, recoveryKey: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret(), iv);
  cipher.setAAD(Buffer.from(`recovery:${userId}`));
  const data = Buffer.concat([
    cipher.update(recoveryKey, "utf8"),
    cipher.final(),
  ]);
  return ["v1", iv, data, cipher.getAuthTag()]
    .map((part) => (typeof part === "string" ? part : part.toString("base64")))
    .join(".");
}

export function openRecoveryKey(userId: string, sealed: string): string {
  const [version, iv, data, tag] = sealed.split(".");
  if (version !== "v1") throw new Error("Unknown recovery seal");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    secret(),
    Buffer.from(iv, "base64"),
  );
  decipher.setAAD(Buffer.from(`recovery:${userId}`));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(data, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

/**
 * True if this login came from an email link in the last half hour. Checks
 * the session itself, not the handoff from proxy.ts, which leaves this out.
 */
export async function hasFreshEmailLink(userId: string): Promise<boolean> {
  const supabase = await createSupabaseClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims || claims.sub !== userId) return false;

  const now = Date.now() / 1000;
  const methods = (claims.amr ?? []) as {
    method?: string;
    timestamp?: number;
  }[];
  return methods.some(
    ({ method, timestamp }) =>
      EMAIL_LINK_METHODS.has(method ?? "") &&
      typeof timestamp === "number" &&
      now - timestamp < FRESH_FOR_SECONDS,
  );
}
