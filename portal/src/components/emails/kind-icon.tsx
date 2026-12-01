import type { ReactNode } from "react";
import { Award, BellRing, CalendarClock, ClipboardCheck, FileCheck, FileQuestion, KeyRound, Mail, MailX, RefreshCw, Users } from "lucide-react";

/** One icon per kind of automatic email, from its template key. */
export function kindIcon(key: string): ReactNode {
  if (/invite/.test(key) && /panel|reviewer/.test(key)) return <Users />;
  if (/invite/.test(key)) return <CalendarClock />;
  if (/rescheduled/.test(key)) return <RefreshCw />;
  if (/reminder/.test(key)) return <BellRing />;
  if (/verify|reset|two_factor/.test(key)) return <KeyRound />;
  if (/received/.test(key)) return <FileCheck />;
  if (/status/.test(key)) return <ClipboardCheck />;
  if (/document/.test(key)) return <FileQuestion />;
  if (/regret/.test(key)) return <MailX />;
  if (/offer/.test(key)) return <Award />;
  return <Mail />;
}

/** Who an automatic email goes to. */
export function kindAudience(key: string): { label: string; order: number } {
  if (/verify|reset|two_factor/.test(key)) return { label: "Account", order: 2 };
  if (/panel|reviewer|evaluation/.test(key)) return { label: "Panel and reviewers", order: 1 };
  return { label: "Candidates", order: 0 };
}
