"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "./cn";

export type Choice = { value: string; label: string; description?: string; icon?: ReactNode };

/**
 * A single choice shown as illustrated cards instead of a dropdown: an icon, a title and a
 * line of help for each option. Real radio buttons underneath, so keyboards and forms work.
 */
export function ChoiceCards({
  name,
  legend,
  options,
  value,
  defaultValue,
  onChange,
  required,
  columns = 2,
  compact,
}: {
  name: string;
  legend: string;
  options: Choice[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  required?: boolean;
  columns?: 2 | 3 | 4;
  /** Smaller cards without descriptions, for five or more options. */
  compact?: boolean;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-ink">
        {legend}
        {required && <span className="text-danger"> *</span>}
      </legend>
      <div className={cn("grid gap-3", columns === 2 && "sm:grid-cols-2", columns === 3 && "grid-cols-2 sm:grid-cols-3", columns === 4 && "grid-cols-2 sm:grid-cols-4")}>
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "group relative flex cursor-pointer rounded-xl border border-line bg-white transition-[border-color,box-shadow,background-color] duration-150 hover:border-[#c9ced6]",
              "has-[:checked]:border-teal has-[:checked]:bg-tint/50 has-[:checked]:shadow-[inset_0_0_0_1px_var(--du-teal)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal",
              compact ? "flex-col items-center gap-2 px-3 py-4 text-center" : "items-start gap-3 p-4",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              required={required}
              className="peer sr-only"
              {...(value !== undefined ? { checked: value === o.value, onChange: () => onChange?.(o.value) } : { defaultChecked: defaultValue === o.value, onChange: () => onChange?.(o.value) })}
            />
            {o.icon && (
              <span className={cn("flex shrink-0 items-center justify-center rounded-lg bg-off text-muted transition-colors duration-150 peer-checked:bg-teal peer-checked:text-white [&_svg]:size-5", compact ? "size-11" : "size-10")}>
                {o.icon}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span data-choice-label className="block text-base font-medium text-ink">{o.label}</span>
              {o.description && !compact && <span className="mt-0.5 block text-sm text-muted">{o.description}</span>}
            </span>
            <span className={cn("hidden size-5 shrink-0 items-center justify-center rounded-full bg-teal text-white peer-checked:flex", compact && "absolute right-2 top-2")} aria-hidden>
              <Check className="size-3" />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
