import { Slip } from "@/components/slip";
import type { IsoDate } from "@/core/dates";
import type { FeedItem } from "@/server/services/feed";
import { ReplyCard } from "./reply-card";

export function Feed({ items, today }: { items: FeedItem[]; today: IsoDate }) {
  return (
    <ol className="space-y-5">
      {items.map((item) => (
        <li key={item.inputId}>
          <Slip words={item.text}>
            <ReplyCard item={item} today={today} />
          </Slip>
        </li>
      ))}
    </ol>
  );
}
