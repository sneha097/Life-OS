import { z } from "zod";

import { getDb } from "@/server/db/client";
import { serverEnv } from "@/server/env";
import { deliverReminder } from "@/server/reminders/deliver";
import { getPushSender } from "@/server/push/send";
import { getEmailSender, isFromQStash } from "@/server/reminders/providers";

const messageSchema = z.object({ userId: z.uuid(), reminderId: z.uuid() });

/** QStash calls this at the moment a reminder is due. */
export async function POST(request: Request) {
  const body = await request.text();
  if (!(await isFromQStash(request.headers.get("upstash-signature"), body))) {
    return new Response("Invalid signature", { status: 401 });
  }

  const result = await deliverReminder(
    getDb(),
    messageSchema.parse(JSON.parse(body)),
    { push: getPushSender(), email: getEmailSender() },
    serverEnv().NEXT_PUBLIC_SITE_URL,
    new Date(),
  );
  return Response.json({ result });
}
