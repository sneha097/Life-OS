import { timingSafeEqual } from "node:crypto";

import { getDb } from "@/server/db/client";
import { serverEnv } from "@/server/env";
import { getPublisher } from "@/server/reminders/providers";
import { queueReminders } from "@/server/reminders/queue";

/** Vercel Cron calls this once a day. See the schedule in vercel.json. */
export async function GET(request: Request) {
  const secret = serverEnv().CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret || !isSame(header, `Bearer ${secret}`)) {
    return new Response("Not allowed", { status: 401 });
  }

  const publish = getPublisher();
  if (!publish) return Response.json({ queued: 0, reason: "not set up" });
  return Response.json(await queueReminders(getDb(), publish, new Date()));
}

function isSame(received: string, expected: string): boolean {
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
