"use client";

import { useRef, useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import { daysUntil, formatDate, type IsoDate } from "@/core/dates";
import { formatPaise } from "@/core/money";
import { FormError } from "@/features/vault/form-error";
import type { FamilyBill } from "@/server/services/family";
import {
  addFamilyBillAction,
  deleteFamilyBillAction,
  payFamilyBillAction,
} from "./actions";

export function FamilyBills({
  bills,
  today,
}: {
  bills: FamilyBill[];
  today: IsoDate;
}) {
  const unpaid = bills.filter((bill) => bill.repeats || !bill.paid);
  const paid = bills.filter((bill) => !bill.repeats && bill.paid);

  return (
    <div className="space-y-4">
      {unpaid.length > 0 ? (
        <ul className="divide-y-2 divide-dashed divide-rule">
          {unpaid.map((bill) => (
            <BillRow key={bill.id} bill={bill} today={today} />
          ))}
        </ul>
      ) : (
        <p>
          Nothing to pay. Add the bills you share, and everyone sees when
          they&apos;re due.
        </p>
      )}
      {paid.length > 0 && (
        <details>
          <summary className="cursor-pointer text-muted">
            Paid ({paid.length})
          </summary>
          <ul className="mt-2 divide-y-2 divide-dashed divide-rule">
            {paid.map((bill) => (
              <BillRow key={bill.id} bill={bill} today={today} />
            ))}
          </ul>
        </details>
      )}
      <AddBill today={today} />
    </div>
  );
}

function BillRow({ bill, today }: { bill: FamilyBill; today: IsoDate }) {
  const [isPending, startTransition] = useTransition();
  const isDone = !bill.repeats && bill.paid;
  const days = daysUntil(bill.dueOn, today);
  const when =
    days < 0
      ? `${-days} day${days === -1 ? "" : "s"} late`
      : days === 0
        ? "Due today"
        : days === 1
          ? "Due tomorrow"
          : `Due ${formatDate(bill.dueOn)}`;

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words">
          {bill.title}
          {bill.amountPaise !== null && (
            <span className="ml-2 font-normal">
              {formatPaise(bill.amountPaise)}
            </span>
          )}
        </p>
        <p className="text-muted">
          {isDone ? (
            <>Paid by {bill.paid!.by}</>
          ) : (
            <span className={days < 0 ? "font-semibold text-berry" : ""}>
              {when}
            </span>
          )}
          {bill.repeats && " · every month"}
          {bill.repeats && bill.paid && ` · last paid by ${bill.paid.by}`}
        </p>
      </div>
      {!isDone && (
        <Button
          variant="secondary"
          disabled={isPending}
          onClick={() => startTransition(() => payFamilyBillAction(bill.id))}
        >
          {isPending ? "Saving…" : "I paid it"}
        </Button>
      )}
      <Button
        variant="quiet"
        disabled={isPending}
        aria-label={`Delete ${bill.title}`}
        onClick={() => {
          if (confirm(`Delete “${bill.title}” for everyone?`)) {
            startTransition(() => deleteFamilyBillAction(bill.id));
          }
        }}
      >
        Delete
      </Button>
    </li>
  );
}

function AddBill({ today }: { today: IsoDate }) {
  const form = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function add(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const problem = await addFamilyBillAction({
        title: String(formData.get("title")),
        amount: String(formData.get("amount") ?? ""),
        dueOn: String(formData.get("dueOn")),
        monthly: formData.get("monthly") === "on",
      }).catch(() => "That didn't save. Try again.");
      setError(problem);
      if (!problem) form.current?.reset();
    });
  }

  return (
    <details className="rounded-md bg-ink/5 p-3">
      <summary className="cursor-pointer font-semibold">Add a bill</summary>
      <form ref={form} action={add} className="mt-3 space-y-3">
        <TextField
          label="What is it?"
          name="title"
          placeholder="Electricity"
          maxLength={200}
          required
        />
        <div className="flex flex-wrap gap-3">
          <TextField
            label="Amount (if you know it)"
            name="amount"
            inputMode="decimal"
            placeholder="1,200"
          />
          <TextField
            label="Due on"
            name="dueOn"
            type="date"
            defaultValue={today}
            required
          />
        </div>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="monthly"
            className="size-5 accent-leaf"
          />
          Every month
        </label>
        {error && <FormError>{error}</FormError>}
        <Button type="submit" disabled={isPending}>
          {isPending ? "Adding…" : "Add bill"}
        </Button>
      </form>
    </details>
  );
}
