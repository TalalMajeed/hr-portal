"use client";

import type { Reference } from "@/lib/db/schema";
import type { ActionState } from "@/lib/action-state";
import { RowEditor, type RowField } from "./row-editor";

const referenceFields: RowField[] = [
  { key: "name", label: "Name", placeholder: "For example: Prof. Zafar Iqbal", required: true },
  { key: "email", label: "Email", placeholder: "name@example.com" },
  { key: "designation", label: "Position", placeholder: "For example: Professor of Physics" },
  { key: "organisation", label: "Organisation", placeholder: "For example: Quaid-i-Azam University" },
];

export function ReferenceEditor({ rows, action }: { rows: Reference[]; action: (prev: ActionState, fd: FormData) => Promise<ActionState> }) {
  return (
    <RowEditor
      section="references"
      fields={referenceFields}
      initial={rows}
      blank={{ name: "", designation: "", organisation: "", email: "", phone: "" }}
      itemLabel="Reference"
      addLabel="Add a reference"
      emptyText="Add two people who can speak about your work."
      action={action}
    />
  );
}
