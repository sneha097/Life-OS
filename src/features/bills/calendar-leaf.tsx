"use client";

import { useOptimistic, useState, useTransition } from "react";

import { Button } from "@/components/button";
import { daysUntil, type IsoDate } from "@/core/dates";
import { formatPaise } from "@/core/money";
import { describeRepeat, type Repeat } from "@/core/repeats";
import { formatTime } from "@/core/times";
import type { Due } from "@/server/services/dues";
import { finishDue, stopRepeatingDue } from "./actions";
import { calendarParts, describeWhen } from "./describe-due";

/** Long enough to see the stamp land before the page goes. */
const STAMP_MS = 900;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A page from a tear-off wall calendar, with one bill or task on it. */
export function CalendarLeaf({ due, today }: { due: Due; today: IsoDate }) {
  const [isDone, showDone] = useOptimistic(due.status === "done");
  const [hasFailed, setHasFailed] = useState(false);
  const [, startTransition] = useTransition();

  const { day, month, weekday } = calendarParts(due.dueOn);
  const isLate = daysUntil(due.dueOn, today) < 0;
  const doneLabel = due.kind === "bill" ? "Paid" : "Done";

  function finish() {
    setHasFailed(false);
    startTransition(async () => {
      showDone(true); // the stamp lands now, and lifts if saving fails
      try {
        await Promise.all([finishDue(due.id), wait(STAMP_MS)]);
      } catch {
        setHasFailed(true);
      }
    });
  }

  return (
    <article className="slip relative flex flex-col text-center">
      <header
        className={`flex items-baseline justify-between px-4 py-2 font-semibold text-white ${isLate ? "bg-berry" : "bg-ink"}`}
      >
        <span>{month}</span>
        <span>{weekday}</span>
      </header>

      <p className="pt-3 display text-7xl leading-none">{day}</p>
      <p
        className={`mt-1 font-semibold ${isLate ? "text-berry" : "text-muted"}`}
      >
        {describeWhen(due.dueOn, today)}
        {due.dueTime && ` at ${formatTime(due.dueTime)}`}
      </p>

      <div className="mt-3 flex flex-1 flex-col border-t-2 border-dashed border-rule px-4 pt-3 pb-4">
        <h3 className="text-lg leading-tight font-semibold break-words">
          {due.title}
        </h3>
        {due.kind === "bill" && (
          <p className="text-xl">
            {due.amountPaise === null ? (
              <span className="text-base text-muted">Amount not known yet</span>
            ) : (
              <span className="amount">{formatPaise(due.amountPaise)}</span>
            )}
          </p>
        )}
        {due.repeats && <RepeatNote due={due} repeats={due.repeats} />}
        {due.fileInputId && (
          <a
            href={`/files/${due.fileInputId}`}
            target="_blank"
            rel="noreferrer"
            className="text-muted underline underline-offset-4"
          >
            See the bill
          </a>
        )}
        <div className="mt-auto pt-3">
          <Button className="w-full" disabled={isDone} onClick={finish}>
            {hasFailed
              ? "That didn't save. Try again"
              : `Mark as ${doneLabel.toLowerCase()}`}
          </Button>
        </div>
      </div>

      {isDone && <Stamp>{doneLabel}</Stamp>}
    </article>
  );
}

function RepeatNote({ due, repeats }: { due: Due; repeats: Repeat }) {
  const [isPending, startTransition] = useTransition();
  return (
    <p className="text-muted">
      {describeRepeat(repeats)},{" "}
      <button
        type="button"
        disabled={isPending}
        aria-label={`Stop repeating ${due.title}`}
        className="cursor-pointer underline underline-offset-4 hover:text-ink"
        onClick={() => startTransition(() => stopRepeatingDue(due.id))}
      >
        stop
      </button>
    </p>
  );
}

function Stamp({ children }: { children: string }) {
  return (
    <span
      aria-hidden
      className="absolute top-16 left-1/2 -ml-20 w-40 animate-stamp rounded-lg border-4 border-leaf bg-paper/85 py-1 text-center display text-4xl text-leaf"
    >
      {children}
    </span>
  );
}
