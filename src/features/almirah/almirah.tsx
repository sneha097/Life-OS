import Link from "next/link";

import { Photo } from "@/components/photo";
import type { Place } from "@/core/memory/place";
import { Dial, FoldedClothes } from "./drawings";
import { OpeningDoors, OpeningLink } from "./opening";

export interface AlmirahContents {
  /** The newest notes, in the user's words. A photo shows as a polaroid. */
  notes: { text: string; photoId: string | null }[];
  noteCount: number;
  /** A line peeking out of each drawer, such as "Rent, in 15 days". */
  bills: string | null;
  money: string | null;
  hasLocker: boolean;
}

interface AlmirahProps {
  contents: AlmirahContents;
  /** Off on the front page, where there is nothing to open yet. */
  canOpen: boolean;
}

const NOTES_SHOWN = 3;
const NOTES_WHEN_NARROW = 2;
const TILTS = ["-rotate-2", "rotate-1", "-rotate-1", "rotate-2"];

/** What an empty shelf is for, until the user's own notes arrive. */
const SHELF_HINTS = [
  "Where you parked",
  "Train and flight PNRs",
  "Birthdays to remember",
];

/** These two open with a little show before the page changes. */
const OPENS_WITH_A_SHOW: Place[] = ["locker", "diary"];

/** The home screen: one place for each kind of thing. */
export function Almirah({ contents, canOpen }: AlmirahProps) {
  const { notes, noteCount, bills, money, hasLocker } = contents;

  return (
    <section aria-label="Your almirah" className="@container">
      <div className="relative @xl:px-18">
        <Door side="left" />
        <Door side="right" />

        <div className="relative bg-steel-dark pt-3 pb-2">
          <OpeningDoors />
          <div
            aria-hidden
            className="steel-panel absolute inset-x-[-8px] top-0 h-4"
          />
          <div className="mx-3 mt-2 bg-inside shadow-[inset_0_14px_24px_-8px_#000a] @lg:mx-4">
            <Compartment place="shelf" canOpen={canOpen} className="block">
              <div className="flex min-h-44 items-end gap-3 overflow-hidden px-4 pt-6">
                {notes.slice(0, NOTES_SHOWN).map((note, index) => (
                  <div
                    key={`${index}-${note.text}`}
                    className={`w-32 shrink-0 bg-paper px-3 pt-3 pb-2 font-hand leading-snug break-words text-ink ${TILTS[index]} ${index >= NOTES_WHEN_NARROW ? "hidden @xl:block" : ""}`}
                  >
                    {note.photoId && (
                      <Photo
                        inputId={note.photoId}
                        alt=""
                        className="mb-1.5 aspect-square w-full"
                      />
                    )}
                    <p
                      className={note.photoId ? "line-clamp-2" : "line-clamp-4"}
                    >
                      {note.text}
                    </p>
                  </div>
                ))}
                {notes.length === 0 &&
                  SHELF_HINTS.map((hint, index) => (
                    <p
                      key={hint}
                      className={`w-28 shrink-0 border-2 border-dashed border-white/40 px-3 py-3 font-hand leading-snug text-white ${TILTS[index]} ${index >= NOTES_WHEN_NARROW ? "hidden @xl:block" : ""}`}
                    >
                      {hint}
                    </p>
                  ))}
                {notes.length > 0 && notes.length < 3 && (
                  <FoldedClothes
                    className={`ml-auto w-32 shrink-0 @xl:block ${notes.length > 1 ? "hidden" : ""}`}
                  />
                )}
              </div>
              <Ledge name="Shelf" detail={describeCount(noteCount)} />
            </Compartment>

            <div className="grid grid-cols-2">
              <Compartment
                place="locker"
                canOpen={canOpen}
                className="p-3 @lg:p-4"
              >
                <div className="perspective-[700px]">
                  <div className="steel-panel flex h-36 origin-left items-center justify-center gap-5 rounded-sm outline-2 -outline-offset-8 outline-steel-dark transition-transform delay-250 duration-200 group-data-opening:transform-[rotateY(-38deg)]">
                    <Dial className="w-20 transition-transform duration-300 ease-out group-data-opening:rotate-[300deg]" />
                    <span
                      aria-hidden
                      className="h-16 w-3 rounded-full bg-brass transition-transform delay-150 duration-150 group-data-opening:rotate-90"
                    />
                  </div>
                </div>
                <Caption
                  name="Locker"
                  detail={
                    hasLocker
                      ? "Locked with your own key"
                      : "For passwords and ID numbers"
                  }
                />
              </Compartment>
              <Compartment
                place="diary"
                canOpen={canOpen}
                className="p-3 @lg:p-4"
              >
                <div className="flex h-36 items-end justify-center">
                  <Diary />
                </div>
                <Caption name="Diary" detail="Only you can read it" />
              </Compartment>
            </div>

            <div className="grid grid-cols-2 gap-1 bg-steel-dark pt-1">
              <Drawer
                place="bills"
                name="Bills"
                line={bills ?? "Bills and dues land here"}
                canOpen={canOpen}
              />
              <Drawer
                place="money"
                name="Money"
                line={money ?? "Who owes whom, kept here"}
                canOpen={canOpen}
              />
            </div>
          </div>
        </div>
        <div aria-hidden className="flex justify-between px-5">
          <span className="h-4 w-8 bg-steel-dark" />
          <span className="h-4 w-8 bg-steel-dark" />
        </div>
      </div>
    </section>
  );
}

function Compartment({
  place,
  canOpen,
  className,
  children,
}: {
  place: Place;
  canOpen: boolean;
  className: string;
  children: React.ReactNode;
}) {
  const shared = { "data-place": place, className: `group ${className}` };
  if (canOpen) {
    const linkClass = `${shared.className} hover:bg-white/8 focus-visible:-outline-offset-4 focus-visible:outline-brass`;
    return OPENS_WITH_A_SHOW.includes(place) ? (
      <OpeningLink href={`/${place}`} place={place} className={linkClass}>
        {children}
      </OpeningLink>
    ) : (
      <Link href={`/${place}`} {...shared} className={linkClass}>
        {children}
      </Link>
    );
  }
  return <div {...shared}>{children}</div>;
}

/** The front edge of a shelf, with a brass name plate. */
function Ledge({ name, detail }: { name: string; detail: string }) {
  return (
    <div className="steel-panel relative flex items-center gap-3 px-4 py-2 text-white @lg:px-7">
      <Plate>{name}</Plate>
      <span>{detail}</span>
    </div>
  );
}

function Caption({ name, detail }: { name: string; detail: string }) {
  return (
    <div className="mt-3 text-white">
      <Plate>{name}</Plate>
      <p className="mt-1.5 leading-tight">{detail}</p>
    </div>
  );
}

function Plate({ children }: { children: string }) {
  return (
    <span className="inline-block rounded-xs bg-brass px-2.5 py-0.5 font-bold text-ink group-hover:underline">
      {children}
    </span>
  );
}

function Drawer({
  place,
  name,
  line,
  canOpen,
}: {
  place: Place;
  name: string;
  line: string;
  canOpen: boolean;
}) {
  return (
    <Compartment
      place={place}
      canOpen={canOpen}
      className="flex min-w-0 flex-col justify-end pt-4"
    >
      <p className="mx-3 -mb-1 line-clamp-2 bg-paper px-3 pt-1.5 pb-2.5 font-hand text-ink @lg:mx-8">
        {line}
      </p>
      <div className="steel-panel relative flex flex-col items-center gap-3 px-2 py-5">
        <Plate>{name}</Plate>
        <span aria-hidden className="h-3 w-20 rounded-full bg-brass" />
      </div>
    </Compartment>
  );
}

/** Swung open on wide screens. The right one has a mirror, as they do. */
function Door({ side }: { side: "left" | "right" }) {
  const isLeft = side === "left";
  return (
    <div
      aria-hidden
      className={`absolute top-4 bottom-6 hidden w-18 @xl:block ${isLeft ? "left-0" : "right-0"}`}
      style={{ perspective: "700px" }}
    >
      <div
        className="steel-panel relative h-full w-full"
        style={{
          transformOrigin: isLeft ? "right" : "left",
          transform: `rotateY(${isLeft ? 32 : -32}deg)`,
        }}
      >
        {isLeft ? (
          <span className="absolute top-1/2 left-4 h-20 w-3 rounded-full bg-brass" />
        ) : (
          <span className="absolute inset-x-5 top-8 bottom-28 bg-linear-115 from-[#dff1ef] from-30% via-white via-45% to-[#b9dcd8] to-60%" />
        )}
      </div>
    </div>
  );
}

/** A cloth-bound diary whose cover lifts when you open it. */
function Diary() {
  return (
    <div aria-hidden className="relative h-36 w-28 perspective-[600px]">
      <span className="absolute right-6 -bottom-3 h-8 w-4 bg-brass [clip-path:polygon(0_0,100%_0,100%_100%,50%_75%,0_100%)]" />
      <div className="absolute inset-y-1 right-0 left-1 rounded-r-sm bg-paper bg-[repeating-linear-gradient(transparent_0_11px,#cfdcda_11px_12px)] bg-position-[0_18px]" />
      <div className="absolute inset-0 origin-left rounded-[5px] bg-berry transition-transform duration-450 ease-in-out backface-visible group-data-opening:transform-[rotateY(-150deg)]">
        <span className="absolute inset-y-0 left-0 w-3 rounded-l-[5px] bg-[#7d0b2d]" />
        <span className="absolute top-6 right-5 left-7 h-7 rounded-xs bg-paper" />
        <span className="absolute inset-y-0 right-4 w-1.5 bg-[#4f071d]" />
      </div>
    </div>
  );
}

function describeCount(count: number): string {
  if (count === 0) return "Anything you want to remember";
  return count === 1 ? "1 thing" : `${count} things`;
}
