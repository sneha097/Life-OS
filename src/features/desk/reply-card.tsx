import Link from "next/link";

import type { IsoDate } from "@/core/dates";
import { DueSummary } from "@/features/bills/due-summary";
import { BalanceList } from "@/features/money/balance-list";
import { LedgerCard } from "@/features/money/ledger-card";
import type { FeedItem } from "@/server/services/feed";
import { MemoryList } from "@/features/shelf/memory-list";
import { BillForm } from "./bill-form";
import { ForgetButton } from "./forget-button";
import { MoveMenu } from "./move-menu";
import { formatPaise } from "@/core/money";
import { QuestionCard } from "./question-card";
import { SavedCard } from "./saved-card";
import { UndoButton } from "./undo-button";

export function ReplyCard({ item, today }: { item: FeedItem; today: IsoDate }) {
  const { inputId, reply } = item;

  switch (reply.type) {
    case "saved":
      return (
        <>
          <SavedCard inputId={inputId} transaction={reply.transaction} />
          {!item.isFile && <MoveMenu inputId={inputId} current="money" />}
        </>
      );
    case "due":
      // Undoing or moving a finished bill would also remove its payments.
      return (
        <>
          <div className="flex items-center justify-between gap-4">
            <DueSummary due={reply.due} today={today} />
            {reply.due.status === "pending" && <UndoButton inputId={inputId} />}
          </div>
          {reply.due.status === "pending" && !item.isFile && (
            <MoveMenu inputId={inputId} current="bills" />
          )}
        </>
      );
    case "question":
      return (
        // The key clears the form when one question follows another.
        <QuestionCard
          key={reply.question.field}
          inputId={inputId}
          question={reply.question}
        />
      );
    case "bill_details":
      return <BillForm inputId={inputId} details={reply.details} />;
    case "person_history":
      return <LedgerCard ledger={reply.ledger} />;
    case "who_owes":
      return reply.balances.length > 0 ? (
        <BalanceList balances={reply.balances} />
      ) : (
        <p>Everyone is settled. Nobody owes you, and you owe nobody.</p>
      );
    case "whats_due":
      return reply.dues.length > 0 ? (
        <>
          <ul className="divide-y divide-rule">
            {reply.dues.map((due) => (
              <li key={due.id} className="py-2.5 first:pt-0">
                <DueSummary due={due} today={today} />
              </li>
            ))}
          </ul>
          <Link href="/bills" className="underline underline-offset-4">
            Open bills
          </Link>
        </>
      ) : (
        <p>Nothing is due. You&apos;re free.</p>
      );
    case "remembered":
      return (
        <>
          <div className="flex items-center justify-between gap-4">
            <p>It&apos;s on your shelf. Ask for it any time.</p>
            <ForgetButton inputId={inputId} />
          </div>
          {!item.isFile && <MoveMenu inputId={inputId} current="shelf" />}
        </>
      );
    case "split":
      return (
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-semibold">
              {reply.purpose ? `${reply.purpose}, s` : "S"}plit{" "}
              {reply.owed.length + 1} ways
            </p>
            <ul className="mt-1">
              {reply.owed.map(({ name, amountPaise }) => (
                <li key={name}>
                  {name} owes you{" "}
                  <span className="amount">{formatPaise(amountPaise)}</span>
                </li>
              ))}
              <li className="text-muted">
                Your share, {formatPaise(reply.yoursPaise)}, is in this
                month&apos;s spending.
              </li>
            </ul>
          </div>
          <UndoButton inputId={inputId} />
        </div>
      );
    case "recalled":
      return reply.answer ? (
        <>
          <p className="text-xl font-semibold">{reply.answer}</p>
          <p className="mt-3 mb-1 text-sm font-semibold text-muted">
            From your notes
          </p>
          <MemoryList memories={reply.memories} />
        </>
      ) : (
        <MemoryList memories={reply.memories} />
      );
    case "undone":
      return (
        <>
          <div className="flex items-center justify-between gap-4">
            <p className="text-muted">Undone. Nothing is recorded.</p>
            <ForgetButton inputId={inputId} />
          </div>
          {!item.isFile && <MoveMenu inputId={inputId} current={null} />}
        </>
      );
    case "message":
      return <p>{reply.text}</p>;
  }
}
