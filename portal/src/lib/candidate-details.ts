import type { Education, Experience } from "@/lib/db/schema";
import { CNIC_RE, formatCnic } from "@/lib/phone";

/**
 * The personal, education and job details every application asks for. The form fields, their
 * names and the checks live here, so the application form and My profile stay the same.
 */
export const DEGREES = [
  { key: "bachelors", label: "Bachelors", level: "4", required: true },
  { key: "masters", label: "Masters", level: "5", required: false },
  { key: "phd", label: "PhD", level: "6", required: false },
] as const;

export type CandidateDetails = {
  fatherName: string;
  cnic: string;
  passport: string;
  field: string;
  education: Education[];
  experience: Experience[];
  notWorking: boolean;
};

export const currentJob = (experience: Experience[]) => experience.find((e) => e.current);

const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);

function yearError(value: string) {
  const year = Number(value);
  return /^\d{4}$/.test(value) && year >= 1940 && year <= new Date().getFullYear() + 10 ? "" : "Enter a year, such as 2014.";
}

/**
 * Reads the details from a form. `values` holds whatever was typed, so a half-finished draft is
 * kept; `errors` says what is still missing or wrong before it can be submitted.
 */
export function readDetails(fd: FormData, saved: CandidateDetails) {
  const errors: Record<string, string> = {};
  const fatherName = text(fd, "fatherName", 120);
  const field = text(fd, "field", 160);
  if (fatherName.length < 2) errors.fatherName = "Enter your father's name.";
  if (field.length < 2) errors.field = "Enter your field or discipline.";

  const noCnic = fd.get("noCnic") === "on";
  const cnic = noCnic ? "" : formatCnic(text(fd, "cnic", 40));
  const passport = noCnic ? text(fd, "passport", 30).toUpperCase() : "";
  if (noCnic) {
    if (!/^[A-Z0-9][A-Z0-9 -]{4,}$/.test(passport)) errors.passport = "Enter your passport number.";
  } else if (!CNIC_RE.test(cnic)) errors.cnic = "Enter all 13 digits of your CNIC.";

  const education: Education[] = [];
  for (const d of DEGREES) {
    const id = `edu_${d.key}`;
    const institution = text(fd, `${id}_university`, 200);
    const startYear = text(fd, `${id}_from`, 4);
    const year = text(fd, `${id}_to`, 4);
    if (!institution && !startYear && !year && !d.required) continue;
    if (institution.length < 2) errors[`${id}_university`] = "Enter the university.";
    const from = yearError(startYear);
    const to = yearError(year);
    if (from) errors[`${id}_from`] = from;
    if (to) errors[`${id}_to`] = to;
    else if (!from && Number(year) < Number(startYear)) errors[`${id}_to`] = "This is before the starting year.";
    if (!institution && !startYear && !year) continue;
    const old = saved.education.find((e) => e.level === d.level && e.institution === institution);
    education.push({ ...(old ?? { degree: d.label, level: d.level, field: "", grade: "" }), institution, startYear, year });
  }
  education.push(...saved.education.filter((e) => !DEGREES.some((d) => d.level === e.level)));

  const notWorking = fd.get("notWorking") === "on";
  const experience = saved.experience.filter((e) => !e.current);
  if (!notWorking) {
    const employer = text(fd, "job_organisation", 200);
    const designation = text(fd, "job_position", 200);
    const from = text(fd, "job_from", 10);
    if (employer.length < 2) errors.job_organisation = "Enter the organisation, or tick the box if you aren't working.";
    if (designation.length < 2) errors.job_position = "Enter your position.";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || Number.isNaN(Date.parse(from))) errors.job_from = "Enter the date you started.";
    else if (Date.parse(from) > Date.now() + 86_400_000) errors.job_from = "This date is in the future.";
    if (employer || designation || from) {
      const old = currentJob(saved.experience);
      experience.unshift({ duties: "", ...(old?.employer === employer ? old : {}), employer, designation, from, to: "", current: true });
    }
  }

  const values: CandidateDetails = { fatherName, cnic, passport, field, education, experience, notWorking };
  return { values, errors };
}

/** Just the details from a profile row, for the browser. */
export function detailsOf({ fatherName, cnic, passport, field, education, experience, notWorking }: CandidateDetails): CandidateDetails {
  return { fatherName, cnic, passport, field, education, experience, notWorking };
}
