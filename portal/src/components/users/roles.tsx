import type { ReactNode } from "react";
import { Building2, ClipboardCheck, Crown, Gavel, Landmark, ShieldCheck, UserCog, Users } from "lucide-react";
import type { Role } from "@/lib/db/schema";
import type { Tone } from "@/lib/constants";

/** One line on what each kind of account is for, with its icon. Shared by the add-user steps, the manage popup and the role guide. */
export const ROLE_META: Record<Exclude<Role, "candidate">, { icon: ReactNode; description: string; can: string; tone: Tone }> = {
  super_admin: {
    icon: <ShieldCheck />,
    description: "Runs the portal: users, settings, templates and the audit log.",
    can: "Everything, including users, roles, settings, templates and the audit log.",
    tone: "danger",
  },
  ed: {
    icon: <Crown />,
    description: "Approves positions, adverts, shortlists and panels.",
    can: "Approves positions, ads, shortlists and panels, signs off reports and sees every position.",
    tone: "teal",
  },
  hr: {
    icon: <UserCog />,
    description: "Runs each hiring process from advert to offer.",
    can: "Creates positions, posts ads, screens, schedules, sends emails and sees every dashboard.",
    tone: "teal",
  },
  hiring_lead: {
    icon: <Landmark />,
    description: "A dean or manager who drafts the ToRs and proposes the shortlist.",
    can: "Drafts ToRs and the JD, proposes the shortlist and panel, and reviews evaluations for their own positions.",
    tone: "success",
  },
  reviewer: {
    icon: <ClipboardCheck />,
    description: "Scores the applications assigned to them.",
    can: "Scores assigned applications against the shortlisting rubric. Nothing else.",
    tone: "sand",
  },
  panel: {
    icon: <Users />,
    description: "Interviews candidates and submits evaluations.",
    can: "Marks availability, sees assigned candidates and submits evaluations.",
    tone: "sand",
  },
  board: {
    icon: <Gavel />,
    description: "Reads the Selection Board packs. Read only.",
    can: "Reads Board packs. Cannot change anything.",
    tone: "neutral",
  },
  agency: {
    icon: <Building2 />,
    description: "A recruitment agency that uploads sourced candidates.",
    can: "Uploads sourced candidates to the positions shared with them.",
    tone: "warning",
  },
};

export const STAFF_ROLE_ORDER: Exclude<Role, "candidate">[] = ["super_admin", "ed", "hr", "hiring_lead", "reviewer", "panel", "board", "agency"];
