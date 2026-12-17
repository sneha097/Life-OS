interface SlipProps {
  /** What the user wrote, shown in handwriting at the top. */
  words?: string;
  /** Plays the printing animation. Use it for something that just arrived. */
  isNew?: boolean;
  children: React.ReactNode;
}

/** One paper slip: your words on top, and what LIFE OS made of them below. */
export function Slip({ words, isNew = false, children }: SlipProps) {
  return (
    <article className={`slip ${isNew ? "animate-print" : ""}`}>
      {words && (
        <p className="mx-5 border-b-2 border-dashed border-rule pt-4 pb-2.5 font-hand text-xl leading-snug break-words whitespace-pre-wrap">
          {words}
        </p>
      )}
      <div className="px-5 pt-3.5 pb-4">{children}</div>
    </article>
  );
}
