import { Photo } from "@/components/photo";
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
            {item.photoId && (
              <Photo
                inputId={item.photoId}
                alt={item.text}
                className="mb-3 max-h-80 w-full rounded-sm"
              />
            )}
            <ReplyCard item={item} today={today} />
          </Slip>
        </li>
      ))}
    </ol>
  );
}
