import type { ComponentProps } from "react";

const STYLES = {
  primary: "bg-rani px-4 text-white hover:bg-rani-dark",
  secondary: "bg-haldi-light px-4 text-ink hover:bg-haldi",
  quiet: "px-1 text-muted underline-offset-4 hover:text-ink hover:underline",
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
  return (
    <button
      type={type}
      className={`min-h-11 cursor-pointer rounded-md py-1.5 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${STYLES[variant]} ${className}`}
      {...props}
    />
  );
}
