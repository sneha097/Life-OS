import "server-only";
import { Client, Receiver } from "@upstash/qstash";

import { serverEnv } from "@/server/env";
import type { SendEmail } from "./deliver";
import type { Publish } from "./queue";

/** Returns null until QStash and at least one way to reach people are set up. */
export function getPublisher(): Publish | null {
  const env = serverEnv();
  const canReach = env.VAPID_PRIVATE_KEY || env.RESEND_API_KEY;
  if (!env.QSTASH_TOKEN || !canReach) return null;

  const client = new Client({
    token: env.QSTASH_TOKEN,
    baseUrl: env.QSTASH_URL,
  });
  return async (message, deliverAt) => {
    await client.publishJSON({
      url: `${env.NEXT_PUBLIC_SITE_URL}/api/reminders`,
      body: message,
      notBefore: Math.floor(deliverAt.getTime() / 1000),
      retries: 3,
    });
  };
}

/** Proves that a request really came from our QStash account. */
export async function isFromQStash(
  signature: string | null,
  body: string,
): Promise<boolean> {
  const env = serverEnv();
  const currentSigningKey = env.QSTASH_CURRENT_SIGNING_KEY;
  const nextSigningKey = env.QSTASH_NEXT_SIGNING_KEY;
  if (!signature || !currentSigningKey || !nextSigningKey) return false;

  try {
    const receiver = new Receiver({ currentSigningKey, nextSigningKey });
    return await receiver.verify({
      signature,
      body,
      url: `${env.NEXT_PUBLIC_SITE_URL}/api/reminders`,
    });
  } catch {
    return false;
  }
}

/** Returns null when Resend isn't set up. */
export function getEmailSender(): SendEmail | null {
  const env = serverEnv();
  if (!env.RESEND_API_KEY) return null;

  return async ({ idempotencyKey, ...email }) => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({ from: env.REMINDER_FROM_EMAIL, ...email }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Email failed: ${response.status}`);
  };
}
