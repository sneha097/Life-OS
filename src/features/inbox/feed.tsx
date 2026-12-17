import type { FeedItem } from "@/server/services/feed";
import { ReplyCard } from "./reply-card";
import { ScrollToLatest } from "./scroll-to-latest";
import { UserBubble } from "./user-bubble";

export function Feed({ items }: { items: FeedItem[] }) {
  if (items.length === 0) {
    return (
      <div className="py-10">
        <h2 className="text-2xl font-semibold">What happened today?</h2>
        <p className="mt-2 max-w-prose text-muted">
          Write it the way you&apos;d text a friend, in English or Hinglish. If
          something is unclear, LIFE OS asks before it saves anything.
        </p>
      </div>
    );
  }

  return (
    <>
      <ol className="space-y-7 py-6">
        {items.map((item) => (
          <li key={item.inputId} className="space-y-2">
            <UserBubble text={item.text} />
            <ReplyCard inputId={item.inputId} reply={item.reply} />
          </li>
        ))}
      </ol>
      <ScrollToLatest latestId={items[items.length - 1].inputId} />
    </>
  );
}
