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
    <label className="block flex-1">
      <span className={hideLabel ? "sr-only" : "mb-1 block font-medium"}>
        {label}
      </span>
      <input
        className="min-h-10 w-full rounded-md border border-rule bg-sheet px-3 placeholder:text-muted"
        {...props}
      />
    </label>
  );
}
