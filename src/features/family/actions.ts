"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { SAVE_LIMIT_REACHED, takeSaveTurn } from "@/server/ai/usage";
import { DEMO_BLOCKED, isDemo } from "@/features/demo/guard";

import { parseAmount } from "@/core/money";
import { checkSensitivity } from "@/core/memory/sensitive";
import { getServiceContext } from "@/server/services/context";
import * as family from "@/server/services/family";

// Every answer is a sentence to show, or null when it worked.

const name = z.string().trim().min(1).max(40);
const noteText = z.string().trim().min(1).max(2000);
const id = z.uuid();

const REASONS: Record<
  Extract<family.FamilyChange, { ok: false }>["reason"],
  string
> = {
  "in-family":
    "You're already in a family space. Leave it first to join another.",
  "not-owner": "Only the person who runs this family space can do that.",
  full: `A family space holds up to ${family.MAX_MEMBERS} people.`,
  invalid: "This invite has expired or was already used. Ask for a new link.",
};

const SHARED_SECRET =
  "Passwords, PINs and card details don't belong in a shared space. Put them in your locker instead.";

function isSecret(text: string): boolean {
  const sensitivity = checkSensitivity(text);
  return sensitivity === "never" || sensitivity === "secret";
}

function done(result: family.FamilyChange): string | null {
  revalidatePath("/", "layout");
  return result.ok ? null : REASONS[result.reason];
}

export async function createFamilyAction(
  familyName: string,
  myName: string,
): Promise<string | null> {
  return done(
    await family.createFamily(await getServiceContext(), {
      familyName: name.parse(familyName),
      myName: name.parse(myName),
    }),
  );
}

export async function createInviteAction(): Promise<
  { code: string } | { error: string }
> {
  if (await isDemo()) return { error: DEMO_BLOCKED };
  const result = await family.createInvite(await getServiceContext());
  return result.ok ? { code: result.code } : { error: REASONS[result.reason] };
}

export async function joinFamilyAction(
  code: string,
  myName: string,
): Promise<string | null> {
  return done(
    await family.joinFamily(await getServiceContext(), {
      code: z.string().min(10).max(100).parse(code),
      myName: name.parse(myName),
    }),
  );
}

export async function leaveFamilyAction(): Promise<void> {
  if (await isDemo()) throw new Error(DEMO_BLOCKED);
  await family.leaveFamily(await getServiceContext());
  revalidatePath("/", "layout");
}

export async function removeMemberAction(
  memberId: string,
): Promise<string | null> {
  if (await isDemo()) return DEMO_BLOCKED;
  return done(
    await family.removeMember(await getServiceContext(), id.parse(memberId)),
  );
}

export async function addFamilyNoteAction(
  text: string,
): Promise<string | null> {
  const words = noteText.parse(text);
  if (isSecret(words)) return SHARED_SECRET;
  const context = await getServiceContext();
  if (!(await takeSaveTurn(context, "save"))) return SAVE_LIMIT_REACHED;
  const added = await family.addFamilyNote(context, words);
  revalidatePath("/family");
  return added ? null : "You're not in a family space any more.";
}

export async function editFamilyNoteAction(
  noteId: string,
  text: string,
): Promise<string | null> {
  const words = noteText.parse(text);
  if (isSecret(words)) return SHARED_SECRET;
  await family.editFamilyNote(
    await getServiceContext(),
    id.parse(noteId),
    words,
  );
  revalidatePath("/family");
  return null;
}

export async function deleteFamilyNoteAction(noteId: string): Promise<void> {
  await family.deleteFamilyNote(await getServiceContext(), id.parse(noteId));
  revalidatePath("/family");
}

const billInput = z.object({
  title: z.string().trim().min(1).max(200),
  amount: z.string().trim().max(30),
  dueOn: z.iso.date(),
  monthly: z.boolean(),
});

export async function addFamilyBillAction(
  input: z.infer<typeof billInput>,
): Promise<string | null> {
  const bill = billInput.parse(input);
  const context = await getServiceContext();
  if (!(await takeSaveTurn(context, "save"))) return SAVE_LIMIT_REACHED;
  const amountPaise = bill.amount ? parseAmount(bill.amount) : null;
  if (bill.amount && !amountPaise) {
    return "Write the amount as a number, like 1200 or 1.5k.";
  }
  const added = await family.addFamilyBill(context, {
    title: bill.title,
    amountPaise,
    dueOn: bill.dueOn,
    repeats: bill.monthly ? "monthly" : null,
  });
  revalidatePath("/family");
  return added ? null : "You're not in a family space any more.";
}

export async function payFamilyBillAction(billId: string): Promise<void> {
  await family.payFamilyBill(await getServiceContext(), id.parse(billId));
  revalidatePath("/family");
}

export async function deleteFamilyBillAction(billId: string): Promise<void> {
  await family.deleteFamilyBill(await getServiceContext(), id.parse(billId));
  revalidatePath("/family");
}
