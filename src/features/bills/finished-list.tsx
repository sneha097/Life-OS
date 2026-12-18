"use client";

import { useTransition } from "react";

import { Button } from "@/components/button";
import { formatPaise } from "@/core/money";
import { doneWord } from "./describe-due";
import type { Due } from "@/server/services/dues";
import { reopenDue } from "./actions";

export function FinishedList({ dues }: { dues: Due[] }) {
  return (
    <ul className="divide-y divide-rule">
      {dues.map((due) => (
        <FinishedRow key={due.id} due={due} />
      ))}
    </ul>
  );
}

function FinishedRow({ due }: { due: Due }) {
  const [isPending, startTransition] = useTransition();

  return (
    <li className="flex items-center gap-4 py-1.5">
      <span className="min-w-0 flex-1 break-words">{due.title}</span>
      {due.amountPaise !== null && (
        <span className="amount">{formatPaise(due.amountPaise)}</span>
      )}
      <Button
        variant="quiet"
        disabled={isPending}
        aria-label={`Not ${doneWord(due.kind).toLowerCase()}: ${due.title}`}
        onClick={() => startTransition(() => reopenDue(due.id))}
      >
        Not {doneWord(due.kind).toLowerCase()}
      </Button>
    </li>
  );
}
