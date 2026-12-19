import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";

import { asUser } from "@/server/db/as-user";
import { inputs } from "@/server/db/schema";
import { createFileLink } from "@/server/files/storage";
import { getServiceContext } from "@/server/services/context";

/** Opens an uploaded bill or photo through a link that expires after a minute. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { db, userId } = await getServiceContext();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response("Not found", { status: 404 });

  const [input] = await asUser(db, userId, (tx) =>
    tx
      .select({ path: inputs.filePath })
      .from(inputs)
      .where(eq(inputs.id, id.data)),
  );
  const link = input?.path ? await createFileLink(input.path) : null;
  return link
    ? NextResponse.redirect(link)
    : new Response("Not found", { status: 404 });
}
