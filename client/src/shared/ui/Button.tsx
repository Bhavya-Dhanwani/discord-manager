import type { ButtonHTMLAttributes } from "react";

const TONES = {
  primary: "bg-accent text-white hover:brightness-110",
  plain: "bg-raised text-text ring-1 ring-inset ring-line hover:bg-hover",
  danger: "text-danger ring-1 ring-inset ring-line hover:bg-danger/10 hover:ring-danger/50",
  ghost: "text-muted hover:bg-hover hover:text-text",
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: keyof typeof TONES;
  small?: boolean;
}

export function Button({ tone = "plain", small, className = "", type = "button", ...props }: Props) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition disabled:opacity-45 ${small ? "h-8 px-2.5 text-[13px]" : "h-10 px-4"} ${TONES[tone]} ${className}`}
      {...props}
    />
  );
}
