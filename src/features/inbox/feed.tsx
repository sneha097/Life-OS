import { Slip } from "@/components/slip";
import type { IsoDate } from "@/core/dates";
import type { FeedItem } from "@/server/services/feed";
import { ReplyCard } from "./reply-card";
import { ScrollToLatest } from "./scroll-to-latest";

export function Feed({ items, today }: { items: FeedItem[]; today: IsoDate }) {
  if (items.length === 0) {
    return (
      <div className="py-8">
        <h2 className="font-sign text-5xl leading-tight">Aaj kya hua?</h2>
        <p className="mt-2 max-w-md text-lg">
          Tell me about money, bills or anything you need to remember. English
          or Hinglish, both work. If something isn&apos;t clear, I&apos;ll ask
          before I save it.
        </p>
      </div>
    );
  }

  return (
    <>
      <ol className="space-y-5 pt-4 pb-5">
        {items.map((item) => (
          <li key={item.inputId}>
            <Slip words={item.text}>
              <ReplyCard item={item} today={today} />
            </Slip>
          </li>
        ))}
      </ol>
      <ScrollToLatest latestId={items[items.length - 1].inputId} />
    </>
  );
}
