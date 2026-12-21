import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, asc, count, eq, gt, isNull, sql } from "drizzle-orm";

import type { IsoDate } from "@/core/dates";
import { nextDueDate, type Repeat } from "@/core/repeats";
import { asUser, type Transaction } from "@/server/db/as-user";
import {
  families,
  familyBills,
  familyInvites,
  familyMembers,
  familyNotes,
} from "@/server/db/schema";
import type { ServiceContext } from "./context";

/**
 * Family space. Two kinds of code live here, on purpose:
 *
 * - Joining, leaving and invites run on the server's own connection, because
 *   someone joining isn't a member yet, so row-level security would hide the
 *   family from them. Every rule is checked in this file instead.
 * - Notes and bills run as the signed-in user, so row-level security makes
 *   sure only members see and change them, even if this code had a bug.
 */

export const MAX_MEMBERS = 8;
const INVITE_DAYS = 7;

export interface FamilyMember {
  userId: string;
  name: string;
  role: "owner" | "member";
  isMe: boolean;
}

export interface FamilyNote {
  id: string;
  text: string;
  by: string;
  updatedAt: Date;
}

export interface FamilyBill {
  id: string;
  title: string;
  amountPaise: number | null;
  dueOn: IsoDate;
  repeats: Repeat | null;
  /** For a repeating bill, the last time it was paid. */
  paid: { by: string; at: Date } | null;
  addedBy: string;
}

export interface FamilyView {
  id: string;
  name: string;
  isOwner: boolean;
  members: FamilyMember[];
  notes: FamilyNote[];
  bills: FamilyBill[];
}

// ----- Reading, as the user -----

export async function getFamily(
  context: ServiceContext,
): Promise<FamilyView | null> {
  const { db, userId } = context;
  return asUser(db, userId, async (tx) => {
    const [family] = await tx
      .select({ id: families.id, name: families.name })
      .from(families);
    if (!family) return null;

    const [members, notes, bills] = await Promise.all([
      tx
        .select({
          userId: familyMembers.userId,
          name: familyMembers.name,
          role: familyMembers.role,
        })
        .from(familyMembers)
        .orderBy(asc(familyMembers.joinedAt)),
      tx
        .select()
        .from(familyNotes)
        .orderBy(sql`${familyNotes.updatedAt} desc`),
      tx
        .select()
        .from(familyBills)
        .orderBy(asc(familyBills.dueOn), asc(familyBills.createdAt)),
    ]);

    // Someone who left is still named on what they wrote.
    const nameOf = (id: string | null) =>
      members.find((member) => member.userId === id)?.name ??
      "Someone who left";

    return {
      ...family,
      isOwner: members.some(
        (member) => member.userId === userId && member.role === "owner",
      ),
      members: members.map((member) => ({
        ...member,
        isMe: member.userId === userId,
      })),
      notes: notes.map((note) => ({
        id: note.id,
        text: note.text,
        by: nameOf(note.updatedBy ?? note.addedBy),
        updatedAt: note.updatedAt,
      })),
      bills: bills.map((bill) => ({
        id: bill.id,
        title: bill.title,
        amountPaise: bill.amountPaise,
        dueOn: bill.dueOn,
        repeats: bill.repeats,
        paid: bill.paidAt ? { by: nameOf(bill.paidBy), at: bill.paidAt } : null,
        addedBy: nameOf(bill.addedBy),
      })),
    };
  });
}

// ----- Membership, on the server's connection -----

export type FamilyChange =
  | { ok: true }
  | { ok: false; reason: "in-family" | "not-owner" | "full" | "invalid" };

export async function createFamily(
  context: ServiceContext,
  input: { familyName: string; myName: string },
): Promise<FamilyChange> {
  return context.db.transaction(async (tx) => {
    if (await familyOf(tx, context.userId)) {
      return { ok: false, reason: "in-family" };
    }
    const [family] = await tx
      .insert(families)
      .values({ name: input.familyName })
      .returning({ id: families.id });
    await tx.insert(familyMembers).values({
      familyId: family.id,
      userId: context.userId,
      role: "owner",
      name: input.myName,
    });
    return { ok: true };
  });
}

/** A link for one person, valid for a week. Only its hash is stored. */
export async function createInvite(
  context: ServiceContext,
): Promise<{ ok: true; code: string } | Extract<FamilyChange, { ok: false }>> {
  return context.db.transaction(async (tx) => {
    const mine = await familyOf(tx, context.userId);
    if (!mine || mine.role !== "owner")
      return { ok: false, reason: "not-owner" };
    if ((await memberCount(tx, mine.familyId)) >= MAX_MEMBERS) {
      return { ok: false, reason: "full" };
    }
    const code = randomBytes(24).toString("base64url");
    await tx.insert(familyInvites).values({
      familyId: mine.familyId,
      codeHash: hashCode(code),
      expiresAt: new Date(
        context.now.getTime() + INVITE_DAYS * 24 * 60 * 60 * 1000,
      ),
    });
    return { ok: true, code };
  });
}

/** The family an invite leads to, so the join page can say its name. */
export async function readInvite(
  context: ServiceContext,
  code: string,
): Promise<{ familyName: string } | null> {
  const [invite] = await context.db
    .select({ familyName: families.name })
    .from(familyInvites)
    .innerJoin(families, eq(families.id, familyInvites.familyId))
    .where(openInvite(code, context.now));
  return invite ?? null;
}

export async function joinFamily(
  context: ServiceContext,
  input: { code: string; myName: string },
): Promise<FamilyChange> {
  return context.db.transaction(async (tx) => {
    // Locks the invite, so two people can't use one link at the same moment.
    const [invite] = await tx
      .select({ id: familyInvites.id, familyId: familyInvites.familyId })
      .from(familyInvites)
      .where(openInvite(input.code, context.now))
      .for("update");
    if (!invite) return { ok: false, reason: "invalid" };
    if (await familyOf(tx, context.userId)) {
      return { ok: false, reason: "in-family" };
    }
    if ((await memberCount(tx, invite.familyId)) >= MAX_MEMBERS) {
      return { ok: false, reason: "full" };
    }
    await tx.insert(familyMembers).values({
      familyId: invite.familyId,
      userId: context.userId,
      name: input.myName,
    });
    await tx
      .update(familyInvites)
      .set({ usedAt: context.now })
      .where(eq(familyInvites.id, invite.id));
    return { ok: true };
  });
}

/**
 * Leaving keeps what you wrote, for the others. If the owner leaves, the person
 * who joined next takes over. The last one out takes the family with them.
 */
export async function leaveFamily(context: ServiceContext): Promise<void> {
  await context.db.transaction(async (tx) => {
    const mine = await familyOf(tx, context.userId);
    if (!mine) return;
    await tx
      .delete(familyMembers)
      .where(eq(familyMembers.userId, context.userId));

    const [next] = await tx
      .select({ userId: familyMembers.userId })
      .from(familyMembers)
      .where(eq(familyMembers.familyId, mine.familyId))
      .orderBy(asc(familyMembers.joinedAt))
      .limit(1);
    if (!next) {
      await tx.delete(families).where(eq(families.id, mine.familyId));
    } else if (mine.role === "owner") {
      await tx
        .update(familyMembers)
        .set({ role: "owner" })
        .where(eq(familyMembers.userId, next.userId));
    }
  });
}

export async function removeMember(
  context: ServiceContext,
  memberId: string,
): Promise<FamilyChange> {
  return context.db.transaction(async (tx) => {
    const mine = await familyOf(tx, context.userId);
    if (!mine || mine.role !== "owner" || memberId === context.userId) {
      return { ok: false, reason: "not-owner" };
    }
    await tx
      .delete(familyMembers)
      .where(
        and(
          eq(familyMembers.familyId, mine.familyId),
          eq(familyMembers.userId, memberId),
        ),
      );
    return { ok: true };
  });
}

function familyOf(tx: Transaction, userId: string) {
  return tx
    .select({ familyId: familyMembers.familyId, role: familyMembers.role })
    .from(familyMembers)
    .where(eq(familyMembers.userId, userId))
    .then(([row]) => row ?? null);
}

async function memberCount(tx: Transaction, familyId: string) {
  const [{ total }] = await tx
    .select({ total: count() })
    .from(familyMembers)
    .where(eq(familyMembers.familyId, familyId));
  return total;
}

function openInvite(code: string, now: Date) {
  return and(
    eq(familyInvites.codeHash, hashCode(code)),
    isNull(familyInvites.usedAt),
    gt(familyInvites.expiresAt, now),
  );
}

function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

// ----- Notes and bills, as the user -----

/** The user's family, as row-level security sees it. */
async function myFamilyId(tx: Transaction): Promise<string | null> {
  const [row] = await tx.select({ id: families.id }).from(families);
  return row?.id ?? null;
}

export async function addFamilyNote(
  context: ServiceContext,
  text: string,
): Promise<boolean> {
  const { db, userId } = context;
  return asUser(db, userId, async (tx) => {
    const familyId = await myFamilyId(tx);
    if (!familyId) return false;
    await tx
      .insert(familyNotes)
      .values({ familyId, text, addedBy: userId, updatedBy: userId });
    return true;
  });
}

export async function editFamilyNote(
  context: ServiceContext,
  id: string,
  text: string,
): Promise<void> {
  const { db, userId } = context;
  await asUser(db, userId, (tx) =>
    tx
      .update(familyNotes)
      .set({ text, updatedBy: userId, updatedAt: context.now })
      .where(eq(familyNotes.id, id)),
  );
}

export async function deleteFamilyNote(
  context: ServiceContext,
  id: string,
): Promise<void> {
  await asUser(context.db, context.userId, (tx) =>
    tx.delete(familyNotes).where(eq(familyNotes.id, id)),
  );
}

export async function addFamilyBill(
  context: ServiceContext,
  bill: {
    title: string;
    amountPaise: number | null;
    dueOn: IsoDate;
    repeats: Repeat | null;
  },
): Promise<boolean> {
  const { db, userId } = context;
  return asUser(db, userId, async (tx) => {
    const familyId = await myFamilyId(tx);
    if (!familyId) return false;
    await tx.insert(familyBills).values({ familyId, ...bill, addedBy: userId });
    return true;
  });
}

/** A repeating bill moves on to its next date. Others stay, marked paid. */
export async function payFamilyBill(
  context: ServiceContext,
  id: string,
): Promise<void> {
  const { db, userId } = context;
  await asUser(db, userId, async (tx) => {
    const [bill] = await tx
      .select({ dueOn: familyBills.dueOn, repeats: familyBills.repeats })
      .from(familyBills)
      .where(eq(familyBills.id, id));
    if (!bill) return;
    const dueOn = bill.repeats
      ? nextDueDate(bill.dueOn, bill.repeats, Number(bill.dueOn.slice(8)))
      : bill.dueOn;
    await tx
      .update(familyBills)
      .set({ dueOn, paidBy: userId, paidAt: context.now })
      .where(eq(familyBills.id, id));
  });
}

export async function deleteFamilyBill(
  context: ServiceContext,
  id: string,
): Promise<void> {
  await asUser(context.db, context.userId, (tx) =>
    tx.delete(familyBills).where(eq(familyBills.id, id)),
  );
}
