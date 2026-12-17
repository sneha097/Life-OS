"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import type { Question } from "@/core/resolution/question";
import { sendAnswer } from "./actions";
import { UndoButton } from "./undo-button";

export function QuestionCard({
  inputId,
  question,
}: {
  inputId: string;
  question: Question;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function answer(value: string) {
    setError(null);
    startTransition(async () => {
      setError(
        await sendAnswer(inputId, value).catch(
          () => "That didn't send. Check your connection and try again.",
        ),
      );
    });
  }

  return (
    <div className="max-w-xl space-y-3 rounded-lg border border-cloth/30 bg-cloth-tint p-4">
      <p className="font-medium">{question.prompt}</p>

      {question.options.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {question.options.map((option) => (
            <Button
              key={option.value}
              variant="secondary"
              disabled={isPending}
              onClick={() => answer(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      )}

      {question.input && (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            answer(String(data.get("answer")));
          }}
        >
          <TextField
            label="Your answer"
            hideLabel
            name="answer"
            type={question.input}
            inputMode={question.field === "amount" ? "decimal" : undefined}
            placeholder={question.field === "amount" ? "₹500" : undefined}
            autoComplete="off"
            required
          />
          <Button type="submit" disabled={isPending}>
            Save
          </Button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-cloth">
          {error}
        </p>
      )}
      <UndoButton inputId={inputId} label="Don't record this" />
    </div>
  );
}
