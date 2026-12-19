"use client";

import { useEffect, useMemo, useRef } from "react";

import { Button } from "@/components/button";
import { Icon } from "@/components/icon";

/** Choose one photo to lock away with an entry, and see it before saving. */
export function PhotoPicker({
  photo,
  onChange,
}: {
  photo: File | null;
  onChange: (photo: File | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const url = useMemo(
    () => (photo ? URL.createObjectURL(photo) : null),
    [photo],
  );
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  return (
    <div className="flex items-center gap-3">
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          onChange(event.target.files?.[0] ?? null);
          event.target.value = "";
        }}
      />
      {photo && url ? (
        <>
          {/* A local preview: nothing has been uploaded yet. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt="The photo to lock away"
            className="size-16 rounded-sm object-cover"
          />
          <Button variant="quiet" onClick={() => onChange(null)}>
            Remove photo
          </Button>
        </>
      ) : (
        <Button
          variant="secondary"
          onClick={() => input.current?.click()}
          className="inline-flex items-center gap-2"
        >
          <Icon name="camera" />
          Add a photo
        </Button>
      )}
    </div>
  );
}
