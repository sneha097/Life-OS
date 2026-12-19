import { eq } from "drizzle-orm";
import { z } from "zod";

import { asUser } from "@/server/db/as-user";
import { vaultItems } from "@/server/db/schema";
import { readSealed, sealedPath } from "@/server/files/storage";
import { getServiceContext } from "@/server/services/context";

/**
 * Hands a locker or diary photo to its owner's browser, still encrypted. It's
 * unlocked there with the key from their passphrase.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { db, userId } = await getServiceContext();
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response("Not found", { status: 404 });

  const [item] = await asUser(db, userId, (tx) =>
    tx
      .select({ id: vaultItems.id })
      .from(vaultItems)
      .where(eq(vaultItems.id, id.data)),
  );
  const file = item ? await readSealed(sealedPath(userId, item.id)) : null;
  if (!file) return new Response("Not found", { status: 404 });

  return new Response(file, {
    headers: {
      "Content-Type": "application/octet-stream",
      // It's encrypted and never changes, so the browser may keep it.
      "Cache-Control": "private, max-age=86400, immutable",
    },
  });
}
