"use client";

import { useLayoutEffect, useRef, useState, type ChangeEvent, type ComponentProps } from "react";
import { countryFromTimeZone, formatCnic, formatPhone } from "@/lib/phone";
import { Input } from "./field";
import { cn } from "./cn";

type InputProps = Omit<ComponentProps<"input">, "value" | "onChange" | "defaultValue" | "type"> & { defaultValue?: string | null };

/**
 * Keeps an input in a format while people type, paste or delete: separators go in by
 * themselves and the cursor stays after the same digit. Backspace over a separator removes
 * the digit before it.
 */
function useFormatted(initial: string, format: (raw: string) => string) {
  const [value, setValue] = useState(() => format(initial));
  const ref = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (caret.current !== null && el && document.activeElement === el) el.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value;
    let pos = e.target.selectionStart ?? raw.length;
    const atEnd = pos === raw.length;
    const deleting = (e.nativeEvent as InputEvent).inputType === "deleteContentBackward";
    if (deleting && raw.replace(/\D/g, "") === value.replace(/\D/g, "") && pos > 0) {
      let i = pos - 1;
      while (i >= 0 && !/\d/.test(raw[i])) i--;
      if (i >= 0) {
        raw = raw.slice(0, i) + raw.slice(i + 1);
        pos = i;
      }
    }
    const next = format(raw);
    if (atEnd) caret.current = next.length;
    else {
      const digits = raw.slice(0, pos).replace(/\D/g, "").length;
      let p = 0;
      for (let seen = 0; p < next.length && seen < digits; p++) if (/\d/.test(next[p])) seen++;
      caret.current = p;
    }
    setValue(next);
  };

  return { ref, value, onChange };
}

function localCountry() {
  return countryFromTimeZone(typeof Intl === "undefined" ? undefined : Intl.DateTimeFormat().resolvedOptions().timeZone);
}

/** A mobile number in international format. The country is read from the code, or from the browser's time zone for a local number. */
export function PhoneInput({ defaultValue, className, ...props }: InputProps) {
  const f = useFormatted(formatPhone(defaultValue ?? "").value, (raw) => formatPhone(raw, localCountry()).value);
  // The value always carries its code once formatted, so the country follows from it.
  const country = formatPhone(f.value).country;
  return (
    <div className="relative">
      <Input {...props} {...f} type="tel" inputMode="tel" autoComplete="tel" className={cn(country && "pr-12", className)} />
      {country && (
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-medium text-muted" title={country.name}>
          {country.iso}
          <span className="sr-only"> ({country.name})</span>
        </span>
      )}
    </div>
  );
}

/** A CNIC as 12345-1234567-1, with the dashes added as the 13 digits are typed. */
export function CnicInput({ defaultValue, ...props }: InputProps) {
  const f = useFormatted(defaultValue ?? "", formatCnic);
  return <Input {...props} {...f} inputMode="numeric" maxLength={15} />;
}
