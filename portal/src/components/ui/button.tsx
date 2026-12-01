import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "light" | "inverse" | "danger";
export type ButtonSize = "md" | "sm";

const base =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium no-underline whitespace-nowrap select-none " +
  "transition-colors duration-150 ease-du " +
  "disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-teal border-teal text-white hover:bg-teal-dark hover:border-teal-dark",
  secondary: "bg-white border-line text-ink hover:bg-off hover:border-[#d4d8df]",
  ghost: "bg-transparent border-transparent text-muted hover:bg-off hover:text-ink",
  light: "bg-white/10 border-white/30 text-white hover:bg-white/20",
  inverse: "bg-white border-white text-ink hover:bg-off hover:border-off",
  danger: "bg-white border-line text-danger hover:bg-danger-tint hover:border-danger-line",
};

const sizes: Record<ButtonSize, string> = {
  md: "h-9 px-3.5 text-base",
  sm: "h-8 px-2.5 text-sm",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

type Common = { variant?: ButtonVariant; size?: ButtonSize; className?: string; children: ReactNode };

export function Button({ variant, size, className, ...props }: Common & ComponentProps<"button">) {
  return <button type={props.type ?? "button"} className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: Common & ComponentProps<typeof Link>) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

/** For downloads and API routes that must not go through client navigation. */
export function ButtonAnchor({ variant, size, className, ...props }: Common & ComponentProps<"a">) {
  return <a className={buttonClass(variant, size, className)} {...props} />;
}
