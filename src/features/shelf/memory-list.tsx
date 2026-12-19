import { CopyButton } from "@/components/copy-button";
import { Photo } from "@/components/photo";
import { formatDate } from "@/core/dates";
import { findCopyable, type Memory } from "@/core/memory/recall";
import { ForgetButton } from "@/features/desk/forget-button";
import { NoteEditor } from "./note-editor";

export function MemoryList({
  memories,
  canDelete = false,
}: {
  memories: Memory[];
  canDelete?: boolean;
}) {
  return (
    <ul className="divide-y divide-rule">
      {memories.map((memory) => {
        const copyable = findCopyable(memory.text);
        return (
          <li
            key={memory.id}
            className="flex flex-wrap items-center gap-x-4 py-2.5 first:pt-0 last:pb-0"
          >
            {memory.photoId && (
              <Photo
                inputId={memory.photoId}
                alt={memory.text}
                className="size-20 shrink-0 rounded-sm"
              />
            )}
            {canDelete ? (
              <NoteEditor inputId={memory.id} text={memory.text}>
                <NoteText memory={memory} />
                {copyable && (
                  <CopyButton value={copyable} label={`Copy ${copyable}`} />
                )}
                <ForgetButton inputId={memory.id} />
              </NoteEditor>
            ) : (
              <>
                <NoteText memory={memory} />
                {copyable && (
                  <CopyButton value={copyable} label={`Copy ${copyable}`} />
                )}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function NoteText({ memory }: { memory: Memory }) {
  return (
    <div className="min-w-48 flex-1">
      <p className="text-lg break-words whitespace-pre-wrap">{memory.text}</p>
      <p className="text-muted">Saved {formatDate(memory.savedOn)}</p>
    </div>
  );
}
