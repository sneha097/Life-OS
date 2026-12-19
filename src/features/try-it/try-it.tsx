"use client";

import Link from "next/link";
import { useRef, useState } from "react";

import { Slip } from "@/components/slip";
import { Almirah } from "@/features/almirah/almirah";
import { describeBills, describeMoney } from "@/features/almirah/describe";
import { Room } from "@/features/almirah/room";
import { flyTo } from "@/features/almirah/fly-to";
import { MessageBox } from "@/features/desk/message-box";
import { answerLocally, EMPTY_DEMO } from "./demo";

/** Named by what they show, so nobody mistakes them for real notes. */
const EXAMPLES = [
  { label: "save where you parked", text: "Parked at B2 pillar 14" },
  { label: "lock away a password", text: "wifi password is mango-lassi-42" },
  { label: "add a monthly bill", text: "Rent 12000 due on 1st" },
  { label: "note money you lent", text: "Lent Rahul 2000" },
  { label: "ask where you parked", text: "Where did I park?" },
];

/**
 * The real reading rules, running in the visitor's browser. Nothing they type
 * here is sent anywhere, and it's gone when they leave.
 */
export function TryIt({ children }: { children: React.ReactNode }) {
  const [demo, setDemo] = useState(EMPTY_DEMO);
  const [text, setText] = useState("");
  const [reply, setReply] = useState<{ words: string; answer: string } | null>(
    null,
  );
  const boxRef = useRef<HTMLDivElement>(null);

  function keep(words: string) {
    const result = answerLocally(demo, words.trim(), new Date());
    setDemo(result.demo);
    setReply({ words: result.shownWords, answer: result.answer });
    setText("");
    if (result.place) {
      const place = result.place;
      flyTo(place, result.shownWords, boxRef.current);
    }
  }

  const nextExample = EXAMPLES.find(
    (example) => !demo.tried.includes(example.text),
  );
  const today = demo.today ?? "2026-01-01";

  return (
    <Room
      desk={
        <>
          {children}
          <div ref={boxRef} className="space-y-4">
            <MessageBox
              text={text}
              onChange={setText}
              onSubmit={() => text.trim() && keep(text)}
            />
            {nextExample && !text && (
              <p className="text-lg">
                {demo.tried.length === 0 ? "Try it now:" : "Next, try"}{" "}
                <button
                  type="button"
                  className="cursor-pointer text-left font-hand text-xl underline underline-offset-4"
                  onClick={() => keep(nextExample.text)}
                >
                  {nextExample.label}
                </button>
              </p>
            )}
            {reply && (
              <div aria-live="polite">
                <Slip words={reply.words}>
                  <p>{reply.answer}</p>
                </Slip>
              </div>
            )}
            {demo.tried.length >= 3 && (
              <p className="text-lg">
                This one disappears when you leave.{" "}
                <Link
                  href="/login"
                  className="font-semibold underline decoration-2 underline-offset-4"
                >
                  Get your own almirah
                </Link>
              </p>
            )}
          </div>
        </>
      }
      almirah={
        <Almirah
          canOpen={false}
          contents={{
            notes: demo.notes
              .slice(0, 4)
              .map((note) => ({ text: note.text, photoId: null })),
            noteCount: demo.notes.length,
            bills: describeBills(demo.bills, today),
            money: describeMoney(demo.balances, demo.spentPaise),
            hasLocker: demo.hasSecret,
          }}
        />
      }
    />
  );
}
