"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/button";
import { CopyButton } from "@/components/copy-button";
import { FormError } from "@/features/vault/form-error";
import type { FamilyMember } from "@/server/services/family";
import {
  createInviteAction,
  leaveFamilyAction,
  removeMemberAction,
} from "./actions";

export function FamilyPeople({
  familyName,
  members,
  isOwner,
}: {
  familyName: string;
  members: FamilyMember[];
  isOwner: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {members.map((member) => (
          <li
            key={member.userId}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <span>
              <span className="font-semibold">{member.name}</span>
              {member.isMe && " (you)"}
              {member.role === "owner" && (
                <span className="ml-2 text-muted">runs this space</span>
              )}
            </span>
            {isOwner && !member.isMe && (
              <Button
                variant="quiet"
                disabled={isPending}
                onClick={() => {
                  if (confirm(`Remove ${member.name} from ${familyName}?`)) {
                    startTransition(async () =>
                      setError(await removeMemberAction(member.userId)),
                    );
                  }
                }}
              >
                Remove
              </Button>
            )}
          </li>
        ))}
      </ul>
      {error && <FormError>{error}</FormError>}
      {isOwner && <Invite familyName={familyName} />}
      <p className="max-w-prose text-muted">
        Only what you put here is shared. Everyone&apos;s locker, diary, shelf
        and money stay private.
      </p>
      <Button
        variant="quiet"
        disabled={isPending}
        onClick={() => {
          if (
            confirm(
              `Leave ${familyName}? You'll stop seeing its notes and bills. What you wrote stays for the others.`,
            )
          ) {
            startTransition(() => leaveFamilyAction());
          }
        }}
      >
        Leave {familyName}
      </Button>
    </div>
  );
}

function Invite({ familyName }: { familyName: string }) {
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (link) {
    const message = `Join ${familyName} on LIFE OS: ${link}`;
    return (
      <div className="space-y-2 rounded-md bg-ink/5 p-3">
        <p className="font-semibold">Send this link to one person.</p>
        <p className="font-mono text-sm break-all" data-testid="invite-link">
          {link}
        </p>
        <p className="text-muted">It works once, for 7 days.</p>
        <div className="flex flex-wrap gap-3">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center rounded-md bg-steel-dark px-4 font-semibold text-white hover:bg-inside"
          >
            Send on WhatsApp
          </a>
          <CopyButton value={link} label="Copy link" />
          <Button variant="quiet" onClick={() => setLink(null)}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {error && <FormError>{error}</FormError>}
      <Button
        variant="secondary"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            const result = await createInviteAction().catch(() => ({
              error: "That didn't work. Try again.",
            }));
            if ("code" in result) {
              setError(null);
              setLink(`${location.origin}/family/join?code=${result.code}`);
            } else {
              setError(result.error);
            }
          })
        }
      >
        {isPending ? "Making a link…" : "Invite someone"}
      </Button>
    </div>
  );
}
