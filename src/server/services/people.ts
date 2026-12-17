import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";

import type { Person } from "@/core/resolution/match-person";
import type { PersonRef } from "@/core/resolution/resolve";
import type { Transaction } from "@/server/db/as-user";
import { entities } from "@/server/db/schema";

export async function listPeople(tx: Transaction): Promise<Person[]> {
  return tx
    .select({
      id: entities.id,
      displayName: entities.displayName,
      aliases: entities.aliases,
    })
    .from(entities)
    .where(eq(entities.type, "person"))
    .orderBy(asc(entities.displayName));
}

/** Returns the person's id, adding the person or a new alias if needed. */
export async function savePerson(
  tx: Transaction,
  userId: string,
  person: PersonRef,
): Promise<string> {
  if (person.type === "existing") {
    if (person.newAlias) {
      await tx
        .update(entities)
        .set({
          aliases: sql`array_append(${entities.aliases}, ${person.newAlias})`,
        })
        .where(eq(entities.id, person.id));
    }
    return person.id;
  }

  const [added] = await tx
    .insert(entities)
    .values({ userId, type: "person", displayName: person.displayName })
    .onConflictDoNothing()
    .returning({ id: entities.id });
  if (added) return added.id;

  // Another message sent at the same moment added this person first.
  const [existing] = await tx
    .select({ id: entities.id })
    .from(entities)
    .where(
      and(
        eq(entities.type, "person"),
        sql`lower(${entities.displayName}) = lower(${person.displayName})`,
      ),
    );
  return existing.id;
}
