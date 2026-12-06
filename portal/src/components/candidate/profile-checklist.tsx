import { ArrowRight, Circle, CircleCheck, ListChecks } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export type ChecklistItem = { key: string; label: string; detail: string; section: string; required: boolean; done: boolean };

/** Every step of the profile, ticked as it is done. Each row opens that section of My profile. */
export function ProfileChecklist({ items, limitMb }: { items: ChecklistItem[]; limitMb: number }) {
  return (
    <Card>
      <CardHeader
        icon={<ListChecks />}
        title="Your steps"
        description={`Each document goes in its section of My profile. PDF, JPG or PNG, up to ${limitMb} MB each; the photograph must be a JPG or PNG. Some posts ask for more, and the application form says so.`}
      />
      <ol className="divide-y divide-hairline">
        {items.map((i) => (
          <li key={i.key}>
            <a href={`/me/profile#${i.section}`} className="group flex items-center gap-3 px-5 py-3 text-ink no-underline transition-colors duration-150 hover:bg-off">
              {i.done ? <CircleCheck className="size-5 shrink-0 text-success" aria-hidden /> : <Circle className="size-5 shrink-0 text-muted" aria-hidden />}
              <span className="min-w-0 flex-1">
                <span className="block text-base font-medium">{i.label}</span>
                <span className="block text-sm text-muted">{i.detail}</span>
              </span>
              <Badge tone={i.done ? "success" : i.required ? "warning" : "neutral"}>{i.done ? "Done" : i.required ? "Required" : "Optional"}</Badge>
              <ArrowRight className="size-4 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-teal-dark" aria-hidden />
              <span className="sr-only">{i.done ? "done" : "not done"}</span>
            </a>
          </li>
        ))}
      </ol>
    </Card>
  );
}
