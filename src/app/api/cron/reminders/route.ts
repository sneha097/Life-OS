import { timingSafeEqual } from "node:crypto";

import { getDb } from "@/server/db/client";
import { serverEnv } from "@/server/env";
import { DEFAULT_TIME_ZONE } from "@/core/dates";
import { clearOldUsage } from "@/server/ai/usage";
import { resetDemoAccount } from "@/server/demo/demo";
import { getPushSender } from "@/server/push/send";
import { sendMorningSummaries } from "@/server/reminders/morning";
import { getPublisher } from "@/server/reminders/providers";
import { queueReminders } from "@/server/reminders/queue";

/**
 * Vercel Cron calls this once a day, at 8:00 in India. See vercel.json. It
 * queues the week's reminders and sends each morning summary.
 */
export async function GET(request: Request) {
  const secret = serverEnv().CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret || !isSame(header, `Bearer ${secret}`)) {
    return new Response("Not allowed", { status: 401 });
  }

  const db = getDb();
  const now = new Date();
  const publish = getPublisher();
  const push = getPushSender();
  const [reminders, morning] = await Promise.all([
    publish ? queueReminders(db, publish, now) : { queued: 0, failed: 0 },
    push
      ? sendMorningSummaries(db, push, now, DEFAULT_TIME_ZONE)
      : { sent: 0, failed: 0 },
  ]);
  await clearOldUsage(db, now);
  const demoReset = await resetDemoAccount(db, now);
  return Response.json({ reminders, morning, demoReset });
}

function isSame(received: string, expected: string): boolean {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
