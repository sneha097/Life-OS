"use client";

import { useRef, useState, useTransition } from "react";

import { Button } from "@/components/button";
import { FormError } from "@/features/vault/form-error";
import type { FamilyNote } from "@/server/services/family";
import {
  addFamilyNoteAction,
  deleteFamilyNoteAction,
  editFamilyNoteAction,
} from "./actions";

const WHEN = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata",
});

export function FamilyNotes({ notes }: { notes: FamilyNote[] }) {
  return (
    <div className="space-y-4">
      <AddNote />
      {notes.length > 0 ? (
        <ul className="divide-y-2 divide-dashed divide-rule">
          {notes.map((note) => (
            <NoteRow key={note.id} note={note} />
          ))}
        </ul>
      ) : (
        <p className="text-muted">
          No notes yet. Try “Gas cylinder booked, comes Friday” or “Mummy’s BP
          tablet: one after breakfast”.
        </p>
      )}
    </div>
  );
}

function NoteBox({
  defaultValue,
  label,
}: {
  defaultValue?: string;
  label: string;
}) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <textarea
        name="text"
        rows={2}
        maxLength={2000}
        required
        defaultValue={defaultValue}
        placeholder="Write something for everyone"
        className="w-full rounded-md border border-muted/60 bg-paper p-3 placeholder:text-muted"
      />
    </label>
  );
}

function AddNote() {
  const form = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function add(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const problem = await addFamilyNoteAction(
        String(formData.get("text")),
      ).catch(() => "That didn't save. Try again.");
      setError(problem);
      if (!problem) form.current?.reset();
    });
  }

  return (
    <form ref={form} action={add} className="space-y-2">
      <NoteBox label="New note for the family" />
      {error && <FormError>{error}</FormError>}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Sharing…" : "Share with family"}
      </Button>
    </form>
  );
}

function NoteRow({ note }: { note: FamilyNote }) {
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (isEditing) {
    return (
      <li className="py-3">
        <form
          className="space-y-2"
          action={(formData) =>
            startTransition(async () => {
              const problem = await editFamilyNoteAction(
                note.id,
                String(formData.get("text")),
              ).catch(() => "That didn't save. Try again.");
              setError(problem);
              if (!problem) setIsEditing(false);
            })
          }
        >
          <NoteBox label="Edit note" defaultValue={note.text} />
          {error && <FormError>{error}</FormError>}
          <div className="flex gap-3">
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save"}
            </Button>
            <Button variant="quiet" onClick={() => setIsEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-start gap-x-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-hand text-xl leading-snug break-words whitespace-pre-wrap">
          {note.text}
        </p>
        <p className="text-muted">
          {note.by}, {WHEN.format(note.updatedAt)}
        </p>
      </div>
      <Button variant="quiet" onClick={() => setIsEditing(true)}>
        Edit
      </Button>
      <Button
        variant="quiet"
        disabled={isPending}
        onClick={() => {
          if (confirm("Delete this note for everyone?")) {
            startTransition(() => deleteFamilyNoteAction(note.id));
          }
        }}
      >
        Delete
      </Button>
    </li>
  );
}
