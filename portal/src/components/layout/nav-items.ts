import type { Role } from "@/lib/db/schema";

/** Cookie that remembers a collapsed sidebar. Plain module, so server and client can both read it. */
export const SIDEBAR_COOKIE = "du_sidebar";

export type NavItem = { href: string; label: string; icon: string; exact?: boolean };

type Page = { href: string; label: string; icon: string; roles?: Role[]; description: string };

type Section = {
  key: string;
  label: string;
  icon: string;
  roles: Role[];
  /** Pages shown as tabs across the top of the section. */
  pages: Page[];
  /** Other paths that belong to the section (detail pages). */
  also?: string[];
  exact?: boolean;
};

const STAFF: Role[] = ["super_admin", "ed", "hr", "hiring_lead"];

/** The signed-in navigation. Each section is one sidebar item; its pages are tabs across the top. */
const SECTIONS: Section[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    icon: "home",
    roles: STAFF,
    exact: true,
    pages: [{ href: "/admin", label: "Dashboard", icon: "home", description: "Your to-do list and where every position is" }],
  },
  {
    key: "hiring",
    label: "Hiring",
    icon: "briefcase",
    roles: STAFF,
    also: ["/admin/applications"],
    pages: [
      { href: "/admin/positions", label: "Positions", icon: "briefcase", description: "Every position and its stage" },
      { href: "/admin/approvals", label: "Approvals", icon: "check", description: "Positions, ads, shortlists and panels waiting for a decision" },
      { href: "/admin/schedule", label: "Schedule", icon: "calendar", description: "Interviews, talks and second rounds by day" },
      { href: "/admin/panelists", label: "Panelists", icon: "users", description: "Panel member directory" },
    ],
  },
  {
    key: "reports",
    label: "Reports",
    icon: "chart",
    roles: ["super_admin", "ed", "hr"],
    pages: [{ href: "/admin/reports", label: "Reports", icon: "chart", description: "Pipeline, time to hire, sources and exports" }],
  },
  {
    key: "comms",
    label: "Communication",
    icon: "mail",
    roles: ["super_admin", "hr"],
    pages: [
      { href: "/admin/emails", label: "Emails", icon: "mail", description: "Every email the portal sent" },
      { href: "/admin/templates", label: "Templates", icon: "file", description: "Email and job description templates" },
    ],
  },
  {
    key: "system",
    label: "Administration",
    icon: "shield",
    roles: ["super_admin", "hr", "ed"],
    pages: [
      { href: "/admin/users", label: "Users and roles", icon: "shield", roles: ["super_admin", "hr"], description: "Staff, reviewers, panelists and agencies" },
      { href: "/admin/import", label: "Import", icon: "upload", roles: ["super_admin", "hr"], description: "Bring in candidates from a spreadsheet" },
      { href: "/admin/audit", label: "Audit log", icon: "list", roles: ["super_admin", "ed"], description: "Every view, change and email" },
      { href: "/admin/settings", label: "Settings", icon: "settings", roles: ["super_admin"], description: "Uploads, email and data" },
    ],
  },
  { key: "review", label: "My reviews", icon: "check", roles: ["reviewer"], pages: [{ href: "/review", label: "My reviews", icon: "check", description: "Applications to score" }] },
  { key: "panel", label: "My panels", icon: "users", roles: ["panel"], pages: [{ href: "/panel", label: "My panels", icon: "users", description: "Invitations, availability and evaluations" }] },
  { key: "board", label: "Board packs", icon: "file", roles: ["board"], pages: [{ href: "/board", label: "Board packs", icon: "file", description: "Selection Board packs" }] },
  { key: "agency", label: "Open positions", icon: "briefcase", roles: ["agency"], pages: [{ href: "/agency", label: "Open positions", icon: "briefcase", description: "Positions you can add candidates to" }] },
  {
    key: "me",
    label: "My applications",
    icon: "home",
    roles: ["candidate"],
    exact: true,
    pages: [{ href: "/me", label: "My applications", icon: "home", description: "Your applications, invitations and messages" }],
  },
  { key: "profile", label: "My profile", icon: "user", roles: ["candidate"], pages: [{ href: "/me/profile", label: "My profile", icon: "user", description: "Qualifications, experience and documents" }] },
  { key: "careers", label: "Browse jobs", icon: "search", roles: ["candidate"], pages: [{ href: "/#positions", label: "Browse jobs", icon: "search", description: "Open positions at DU" }] },
];

export type NavSection = { key: string; label: string; icon: string; href: string; match: string[]; exact?: boolean; tabs: NavItem[] };

/** Sidebar sections for a role, each with the pages that role may open. */
export function sectionsFor(role: Role): NavSection[] {
  return SECTIONS.filter((s) => s.roles.includes(role))
    .map((s) => {
      const pages = s.pages.filter((p) => !p.roles || p.roles.includes(role));
      return {
        key: s.key,
        label: s.label,
        icon: s.icon,
        href: pages[0]?.href ?? "",
        exact: s.exact,
        match: [...pages.map((p) => p.href), ...(s.also ?? [])],
        tabs: pages.map((p) => ({ href: p.href, label: p.label, icon: p.icon })),
      };
    })
    .filter((s) => s.href);
}

/** The section-level tabs for one section, by key. */
export function sectionTabs(role: Role, key: string) {
  return sectionsFor(role).find((s) => s.key === key)?.tabs ?? [];
}

/** Every page a role can open, for the search popup. */
export function searchablePages(role: Role) {
  const pages = SECTIONS.filter((s) => s.roles.includes(role)).flatMap((s) =>
    s.pages.filter((p) => !p.roles || p.roles.includes(role)).map((p) => ({ href: p.href, label: p.label, icon: p.icon, description: p.description, section: s.label })),
  );
  const extra = [
    { href: "/account", label: "My account", icon: "user", description: "Password and two-step sign-in", section: "Account" },
    ...(["super_admin", "hr", "hiring_lead"].includes(role)
      ? [{ href: "/admin/positions?new=1", label: "New position", icon: "plus", description: "Start a position request", section: "Hiring" }]
      : []),
  ];
  return [...pages, ...extra];
}

/** @deprecated Kept for callers that still want a flat list. */
export function navFor(role: Role): NavItem[] {
  return sectionsFor(role).map((s) => ({ href: s.href, label: s.label, icon: s.icon, exact: s.exact }));
}
