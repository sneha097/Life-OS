import type { ComponentProps } from "react";

const STYLES = {
  primary: "bg-cloth text-white hover:bg-cloth-dark",
  secondary: "border border-rule bg-sheet text-ink hover:border-cloth",
  quiet: "text-muted underline-offset-4 hover:text-ink hover:underline",
};

interface ButtonProps extends ComponentProps<"button"> {
  variant?: keyof typeof STYLES;
}

export function Button({
  variant = "primary",
  type = "button",
  className = "",
  ...props
}: ButtonProps) {
  const padding = variant === "quiet" ? "px-1" : "px-4";
  return (
    <button
      type={type}
      className={`min-h-10 rounded-md ${padding} font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${STYLES[variant]} ${className}`}
      {...props}
    />
  );
}
