"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import type { ProfileUploadResult } from "@/actions/candidate";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { SaveStatus, useAutosave } from "@/components/ui/autosave";
import { cn } from "@/components/ui/cn";
import { FileSlot } from "./file-slot";

export type RowField = {
  key: string;
  label: string;
  type?: "text" | "select" | "date" | "number" | "textarea" | "checkbox";
  options?: { value: string; label: string }[];
  wide?: boolean;
  hint?: string;
  placeholder?: string;
  required?: boolean;
  inputMode?: "numeric" | "text" | "url";
};

type Value = string | number | boolean | undefined;
type Row = { id: number; values: Record<string, Value> };

/** A document each entry carries, such as the degree certificate for a qualification. */
export type EntryFile = {
  kind: string;
  title: string;
  formats: string;
  /** The name the file is kept under, from the entry's own fields. */
  label: (values: Record<string, Value>) => string;
  upload: (fd: FormData) => Promise<ProfileUploadResult>;
  docs: { id: number; filename: string }[];
  limitMb: number;
};

/**
 * Edits a list of entries (qualifications, jobs, publications, references) and saves the whole
 * list as JSON while the person types. An entry waits to be saved until its required fields are
 * filled in. With `file`, each entry also has its own document, uploaded as soon as it is picked.
 */
export function RowEditor({
  section,
  fields,
  initial,
  blank,
  itemLabel,
  addLabel,
  emptyText,
  action,
  file,
}: {
  section: string;
  fields: RowField[];
  initial: Record<string, Value>[];
  blank: Record<string, Value>;
  itemLabel: string;
  addLabel: string;
  emptyText: string;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  file?: EntryFile;
}) {
  const nextId = useRef(initial.length + 1);
  const [rows, setRows] = useState<Row[]>(() => initial.map((values, i) => ({ id: i + 1, values })));
  const missing = (r: Row) => fields.filter((f) => f.required && !(f.key === "to" && r.values.current) && String(r.values[f.key] ?? "").trim() === "").map((f) => f.label);
  const incomplete = rows.findIndex((r) => missing(r).length > 0);

  const { state, schedule } = useAutosave(() => {
    if (incomplete >= 0) return null;
    const fd = new FormData();
    fd.set("section", section);
    fd.set("rows", JSON.stringify(rows.map((r) => r.values)));
    return action(null, fd);
  });

  // Save after every change to the list, but not on the first render.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    schedule();
  }, [rows, schedule]);

  const update = (id: number, key: string, value: Value) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, values: { ...r.values, [key]: value } } : r)));
  const add = () => setRows((rs) => [...rs, { id: nextId.current++, values: { ...blank } }]);
  const remove = (id: number) => setRows((rs) => rs.filter((r) => r.id !== id));

  return (
    <div className="grid gap-4">
      <SaveStatus
        state={
          incomplete >= 0 && state.status !== "saving"
            ? { status: "idle" }
            : state
        }
        idle={incomplete >= 0 ? `${itemLabel} ${incomplete + 1} saves once you fill in ${missing(rows[incomplete]).join(", ").toLowerCase()}.` : undefined}
      />
      {rows.length === 0 && <p className="text-base text-muted">{emptyText}</p>}
      {rows.map((row, index) => (
        <fieldset key={row.id} className="rounded-xl border border-line bg-off/60 p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <legend className="text-base font-semibold">
              {itemLabel} {index + 1}
            </legend>
            <Button variant="ghost" size="sm" onClick={() => remove(row.id)} aria-label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`}>
              <Trash2 aria-hidden /> Remove
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) => {
              const id = `${section}-${row.id}-${f.key}`;
              const v = row.values[f.key];
              const disabled = f.key === "to" && row.values.current === true;
              if (f.type === "checkbox") {
                return (
                  <div key={f.key} className={cn("flex items-end", f.wide && "sm:col-span-2")}>
                    <Checkbox id={id} label={f.label} checked={v === true} onChange={(e) => update(row.id, f.key, e.target.checked)} />
                  </div>
                );
              }
              return (
                <Field key={f.key} label={f.label} htmlFor={id} hint={f.hint} required={f.required} className={cn(f.wide && "sm:col-span-2")}>
                  {f.type === "select" ? (
                    <Select id={id} value={String(v ?? "")} onChange={(e) => update(row.id, f.key, e.target.value)}>
                      {f.options?.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </Select>
                  ) : f.type === "textarea" ? (
                    <Textarea id={id} rows={3} value={String(v ?? "")} placeholder={f.placeholder} onChange={(e) => update(row.id, f.key, e.target.value)} />
                  ) : (
                    <Input
                      id={id}
                      type={f.type === "date" ? "date" : f.type === "number" ? "number" : "text"}
                      inputMode={f.inputMode}
                      min={f.type === "number" ? 1 : undefined}
                      value={String(v ?? "")}
                      placeholder={f.placeholder}
                      disabled={disabled}
                      onChange={(e) => update(row.id, f.key, f.type === "number" ? Number(e.target.value) : e.target.value)}
                    />
                  )}
                </Field>
              );
            })}
          </div>
          {file && (
            <FileSlot
              className="mt-4"
              upload={file.upload}
              kind={file.kind}
              title={file.title}
              formats={file.formats}
              limitMb={file.limitMb}
              docLabel={file.label(row.values)}
              current={file.docs.find((d) => d.id === row.values.docId) ?? null}
              onUploaded={(doc) => update(row.id, "docId", doc.id)}
            />
          )}
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={add}>
          <Plus aria-hidden /> {addLabel}
        </Button>
      </div>
    </div>
  );
}
