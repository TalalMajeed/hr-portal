"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "./button";
import { Checkbox, Textarea } from "./field";
import { useFormResync } from "./use-form-resync";

export type ListItem = { label: string; required?: boolean };
type Row = { id: number; label: string; required: boolean };

const oneLine = (s: string) => s.replace(/\s*[\r\n]+\s*/g, " ").trim();
const toText = (rows: { label: string; required?: boolean }[]) =>
  rows
    .filter((r) => r.label.trim())
    .map((r) => `${oneLine(r.label)}${r.required ? " *" : ""}`)
    .join("\n");

/**
 * A list people build one entry at a time: a box per entry, a bin to remove it and a button to
 * add another. Enter adds the next entry, and pasting several lines makes one entry of each.
 * The form still sends one value under `name`, an entry per line, with " *" at the end of the
 * required ones, so actions read it with `lines()`. Use it inside a Field with the same `id`.
 */
export function ListInput({
  id,
  name,
  itemLabel,
  items,
  placeholder,
  withRequired,
  reviewLabel,
  onChange,
  splitOnComma,
  locked,
}: {
  id: string;
  /** Leave out when the parent keeps the value itself through `onChange`. */
  name?: string;
  /** What one entry is called, in lower case: "question" gives "Add question". */
  itemLabel: string;
  items: ListItem[];
  placeholder: string;
  /** Each entry gets a Required tick, on for new entries. */
  withRequired?: boolean;
  /** Inside a Wizard: the name of the list on the review step. */
  reviewLabel?: string;
  onChange?: (labels: string[]) => void;
  /** For short names kept comma separated: typing a comma starts the next entry. */
  splitOnComma?: boolean;
  /** Shows the list as text. It is still sent with the form, unchanged. */
  locked?: boolean;
}) {
  const incoming = toText(items);
  const [seen, setSeen] = useState(incoming);
  const [nextId, setNextId] = useState(items.length + 1);
  const [rows, setRows] = useState<Row[]>(() => start(items, 0, !!withRequired));
  const [box, version] = useFormResync<HTMLDivElement>();
  const focusRow = useRef<number | null>(null);

  // The saved list changed behind the form, for example a template was applied: show the new one.
  if (incoming !== seen) {
    setSeen(incoming);
    if (incoming !== toText(rows)) {
      setRows(start(items, nextId, !!withRequired));
      setNextId(nextId + items.length + 1);
    }
  }

  useEffect(() => {
    if (focusRow.current === null) return;
    box.current?.querySelector<HTMLElement>(`[data-row="${focusRow.current}"]`)?.focus();
    focusRow.current = null;
  }, [rows, box]);

  const commit = (next: Row[]) => {
    setRows(next);
    onChange?.(next.map((r) => oneLine(r.label)).filter(Boolean));
  };
  const update = (rowId: number, change: Partial<Row>) => commit(rows.map((r) => (r.id === rowId ? { ...r, ...change } : r)));

  /** Sets the entry at `index`, puts new entries after it, and moves the cursor to the last of them. */
  const insert = (index: number, label: string, more: string[]) => {
    const added = more.map((text, i) => ({ id: nextId + i, label: text, required: !!withRequired }));
    focusRow.current = added[added.length - 1].id;
    setNextId(nextId + added.length);
    commit([...rows.slice(0, index), { ...rows[index], label }, ...added, ...rows.slice(index + 1)]);
  };

  const remove = (index: number) => {
    if (rows.length === 1) {
      focusRow.current = rows[0].id;
      return commit([{ ...rows[0], label: "" }]);
    }
    focusRow.current = rows[index === 0 ? 1 : index - 1].id;
    commit(rows.filter((_, i) => i !== index));
  };

  // What the form sends. A hidden textarea rather than a hidden input, so a wizard's review step can read it.
  const value = name && <textarea name={name} value={toText(rows)} data-review-label={reviewLabel} readOnly hidden tabIndex={-1} />;

  if (locked) {
    return (
      <div id={id}>
        <ul className="grid gap-1.5 text-base text-ink">
          {rows.filter((r) => r.label).map((r) => (
            <li key={r.id} className="rounded-lg border border-line bg-off px-3 py-2">
              {r.label}
              {withRequired && <span className="text-sm text-muted"> ({r.required ? "required" : "optional"})</span>}
            </li>
          ))}
        </ul>
        {value}
      </div>
    );
  }

  return (
    <div ref={box} className="grid gap-2">
      {rows.map((r, i) => (
        <div key={r.id} className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-3">
            <Textarea
              id={i === 0 ? id : `${id}-${r.id}`}
              data-row={r.id}
              aria-label={i === 0 ? undefined : `${itemLabel[0].toUpperCase()}${itemLabel.slice(1)} ${i + 1}`}
              rows={2}
              className="field-sizing-content min-h-10 sm:min-h-9 sm:py-[7px]"
              value={r.label}
              placeholder={placeholder}
              onChange={(e) => {
                const parts = splitOnComma ? e.target.value.split(",") : [];
                if (parts.length > 1) insert(i, parts[0].trim(), parts.slice(1).map((p) => p.trim()));
                else update(r.id, { label: splitOnComma ? e.target.value.trimStart() : e.target.value });
              }}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (r.label.trim()) insert(i, r.label, [""]);
                } else if (e.key === "Backspace" && !r.label && rows.length > 1) {
                  e.preventDefault();
                  remove(i);
                }
              }}
              onPaste={(e) => {
                const parts = e.clipboardData.getData("text").split(splitOnComma ? /[\r\n,]+/ : /[\r\n]+/).map((p) => p.replace(/^\s*[•-]\s+/, "").trim()).filter(Boolean);
                if (parts.length < 2) return;
                e.preventDefault();
                const { selectionStart, selectionEnd } = e.currentTarget;
                parts[0] = r.label.slice(0, selectionStart) + parts[0];
                parts[parts.length - 1] += r.label.slice(selectionEnd);
                insert(i, parts[0], parts.slice(1));
              }}
            />
            {withRequired && (
              <Checkbox key={version} label="Required" className="sm:mt-2" checked={r.required} onChange={(e) => update(r.id, { required: e.target.checked })} />
            )}
          </div>
          <Button variant="ghost" className="h-10 px-2.5 sm:h-9" aria-label={`Remove ${itemLabel} ${i + 1}`} title="Remove" disabled={rows.length === 1 && !r.label} onClick={() => remove(i)}>
            <Trash2 aria-hidden />
          </Button>
        </div>
      ))}
      <div>
        <Button variant="secondary" size="sm" onClick={() => insert(rows.length - 1, rows[rows.length - 1].label, [""])}>
          <Plus aria-hidden /> Add {itemLabel}
        </Button>
      </div>
      {value}
    </div>
  );
}

/** The entries to begin with. An empty list still shows one empty box to type in. */
function start(items: ListItem[], firstId: number, required: boolean): Row[] {
  const list = items.length ? items : [{ label: "", required }];
  return list.map((it, i) => ({ id: firstId + i, label: it.label, required: !!it.required }));
}
