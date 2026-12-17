"use client";

import { useState } from "react";

import { TextField } from "@/components/text-field";
import type { IsoDate } from "@/core/dates";
import { type Memory, recall } from "@/core/memory/recall";
import { MemoryList } from "./memory-list";

export function Shelf({
  memories,
  today,
}: {
  memories: Memory[];
  today: IsoDate;
}) {
  const [search, setSearch] = useState("");
  const shown = search.trim()
    ? recall(search, memories.toReversed(), today, memories.length)
    : memories;

  return (
    <div className="space-y-4">
      <TextField
        label="Find something"
        type="search"
        placeholder="parking, PNR, birthday"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {shown.length > 0 ? (
        <MemoryList memories={shown} canDelete />
      ) : (
        <p>Nothing on your shelf matches that.</p>
      )}
    </div>
  );
}
