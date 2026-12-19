"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { editNote } from "@/features/desk/actions";

/** Edit a shelf note in place. Enter saves, Escape cancels. */
export function NoteEditor({
  inputId,
  text,
  children,
}: {
  inputId: string;
  text: string;
  /** The note as it shows when it isn't being edited. */
  children: React.ReactNode;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function save() {
    const words = draft.trim();
    if (words === text) return setIsEditing(false);
    startTransition(async () => {
      const problem = await editNote(inputId, words).catch(
        () => "That didn't save. Check your connection and try again.",
      );
      setError(problem);
      if (!problem) setIsEditing(false);
    });
  }

  if (!isEditing) {
    return (
      <>
        {children}
        <Button
          variant="quiet"
          onClick={() => {
            setDraft(text);
            setError(null);
            setIsEditing(true);
          }}
        >
          Edit
        </Button>
      </>
    );
  }

  return (
    <div className="w-full">
      <label htmlFor={`edit-${inputId}`} className="sr-only">
        Edit note
      </label>
      <textarea
        id={`edit-${inputId}`}
        value={draft}
        autoFocus
        rows={2}
        maxLength={1000}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setIsEditing(false);
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            save();
          }
        }}
        className="field-sizing-content block w-full resize-none rounded-md border border-muted/60 bg-paper px-3 py-2 text-lg"
      />
      {error && <p className="mt-1 text-berry">{error}</p>}
      <div className="mt-2 flex gap-3">
        <Button onClick={save} disabled={isPending || !draft.trim()}>
          {isPending ? "Saving…" : "Save"}
        </Button>
        <Button variant="quiet" onClick={() => setIsEditing(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
