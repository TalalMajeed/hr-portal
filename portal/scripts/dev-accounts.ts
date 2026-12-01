import type { Role } from "../src/lib/db/schema";

/** Shared password for every development account. Listed in CLAUDE.md. */
export const DEV_PASSWORD = "DevPass-2026";

export type DevAccount = {
  email: string;
  name: string;
  role: Role;
  designation: string;
  organisation: string;
  department?: string;
  discipline?: string;
  /** External reviewers and panelists sign in through /x/<token> instead of a password. */
  externalToken?: string;
};

/** One account per role. The mock data uses the same people, so both seeds agree. */
export const DEV_ACCOUNTS: DevAccount[] = [
  { email: "superadmin@du.test", name: "Faisal Rehman", role: "super_admin", designation: "IT Manager", organisation: "Daanish University", department: "Information Technology" },
  { email: "ed@du.test", name: "Dr. Sadia Nawaz", role: "ed", designation: "Executive Director", organisation: "Daanish University" },
  { email: "hr@du.test", name: "Azhar Mahmood", role: "hr", designation: "Manager Recruitment", organisation: "Daanish University", department: "Human Resources" },
  { email: "lead@du.test", name: "Dr. Mehwish Siddiqui", role: "hiring_lead", designation: "Dean of Computing", organisation: "Daanish University", department: "Computer Science", discipline: "Computer Science" },
  { email: "reviewer@du.test", name: "Dr. Imran Qadir", role: "reviewer", designation: "Associate Professor", organisation: "Daanish University", discipline: "Computer Science" },
  { email: "panel@du.test", name: "Prof. Zafar Iqbal", role: "panel", designation: "Professor of Computer Science", organisation: "Daanish University", discipline: "Computer Science" },
  { email: "board@du.test", name: "Justice (R) Kamran Ali", role: "board", designation: "Chairperson, Selection Board", organisation: "Daanish University" },
  { email: "agency@du.test", name: "Career Pakistan", role: "agency", designation: "Executive search", organisation: "Career Pakistan" },
  { email: "candidate@du.test", name: "Ayesha Khan", role: "candidate", designation: "", organisation: "" },
  {
    email: "external.reviewer@du.test",
    name: "Prof. Lubna Shah",
    role: "reviewer",
    designation: "Professor of Computer Science",
    organisation: "LUMS",
    discipline: "Computer Science",
    externalToken: "dev-external-reviewer-link-000000",
  },
  {
    email: "external.panel@du.test",
    name: "Dr. Kashif Raza",
    role: "panel",
    designation: "Professor",
    organisation: "NUST",
    discipline: "Computer Science",
    externalToken: "dev-external-panel-link-0000000000",
  },
];
