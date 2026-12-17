import type { ComponentProps } from "react";

interface TextFieldProps extends ComponentProps<"input"> {
  label: string;
  hideLabel?: boolean;
}

export function TextField({
  label,
  hideLabel = false,
  ...props
}: TextFieldProps) {
  return (
    <label className="block min-w-0 flex-1">
      <span className={hideLabel ? "sr-only" : "mb-1 block font-semibold"}>
        {label}
      </span>
      <input
        className="min-h-11 w-full rounded-md border border-muted/60 bg-paper px-3 placeholder:text-muted"
        {...props}
      />
    </label>
  );
}
