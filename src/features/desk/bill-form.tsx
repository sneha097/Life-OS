"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import type { BillDetails } from "@/core/bills/read-bill-text";
import { formatPaise } from "@/core/money";
import { saveBill } from "./actions";
import { UndoButton } from "./undo-button";

/** Shows what was read from an uploaded bill, ready to correct and save. */
export function BillForm({
  inputId,
  details,
}: {
  inputId: string;
  details: BillDetails;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { title, amountPaise, dueOn } = details;
  const readAll = title !== null && amountPaise !== null && dueOn !== null;

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          setError(
            await saveBill(inputId, formData).catch(
              () => "That didn't save. Check your connection and try again.",
            ),
          );
        });
      }}
    >
      <p className="font-semibold">
        {readAll
          ? "Is this right?"
          : "I couldn't read everything. Please fill in what's missing."}{" "}
        <a
          href={`/files/${inputId}`}
          target="_blank"
          rel="noreferrer"
          className="font-normal text-muted underline underline-offset-4"
        >
          See the bill
        </a>
      </p>
      <TextField
        label="Bill"
        name="title"
        defaultValue={title ?? ""}
        placeholder="Electricity bill"
        maxLength={60}
        required
      />
      <div className="flex flex-wrap gap-3">
        <TextField
          label="Amount"
          name="amount"
          inputMode="decimal"
          defaultValue={amountPaise === null ? "" : formatPaise(amountPaise)}
          placeholder="₹1,850"
        />
        <TextField
          label="Due on"
          name="dueOn"
          type="date"
          defaultValue={dueOn ?? ""}
          required
        />
      </div>

      {error && (
        <p role="alert" className="font-semibold text-berry">
          {error}
        </p>
      )}
      <div className="flex gap-4">
        <Button type="submit" disabled={isPending}>
          Save bill
        </Button>
        <UndoButton inputId={inputId} label="Don't save it" />
      </div>
    </form>
  );
}
