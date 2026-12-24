# CLAUDE.md

DU Job Portal: a recruitment portal for Daanish University, built for a competition. It is a personal project, not a Codedevza repo, so the Codedevza Team Kit (intake form, Done checklist, design-review passes, branch rules) does not apply here.

## Read first

- [SRS.pdf](SRS.pdf): the requirements. Functional requirements are numbered A1 to I10; refer to them by ID in code comments, commits and PRs. The demo scenario at the end is what the judges will walk through, so it sets the priority.
- [README.md](README.md): what the portal covers, setup, the database migration workflow, repo layout, stack and commands. Keep it current when setup or scripts change.
- [THEME.md](THEME.md): colours, fonts, buttons, cards, forms, focus, layout and motion, taken from du.edu.pk. Every screen follows it. Use its tokens only; if a screen needs something it doesn't cover, decide, then add it to THEME.md in the same change.
- [portal/AGENTS.md](portal/AGENTS.md): this is Next.js 16, which differs from older versions. Check the guides in `portal/node_modules/next/dist/docs/` before writing routing, data fetching, caching or config code. `cacheComponents` is off on purpose: pages read cookies and the database on every request.

## Layout

- Everything lives in one Next.js app in `portal/` (App Router, `src/` directory, TypeScript, Tailwind 4).
- Root holds only the docs: `SRS.pdf`, `README.md`, `THEME.md`, `CLAUDE.md`.
- `src/components/` is the only place for components: `ui/` for primitives (Button, Card, Field, ActionForm, SubmitButton, ConfirmButton, Table and TableCard, Badge, Notice, PageHeader, TabNav, StageTracker, Modal and DialogButton, Wizard, ChoiceCards, StepSections, Pagination), `layout/` for shells, and one folder per area. Pages hold no component definitions beyond small local helpers.
- Route groups: `app/(public)` is the home page (which lists the open positions) and the position pages, `app/(auth)` the sign-in, registration and password pages with their own split layout, `app/(portal)` everything signed in.
- `src/proxy.ts` notes the path a signed-out visitor asked for; `requireUser` sends them to `/login?next=...`, and `next` is carried through sign-in, two-step codes, registration and email verification (`src/lib/return-to.ts`), so people land where they were heading.
- `src/actions/<area>.ts` for server actions, `src/lib/` for domain logic. `src/lib/db/schema.ts` is the single schema.
- Database: Postgres on Neon (project `du-job-portal`, branches `main` for production and `dev` for local). Every schema change is a migration in `portal/migrations/` made with `npm run db:generate`; never change the database by hand or with `drizzle-kit push`. Production deploys run pending migrations first.
- Email goes out through the university mail server (`mail.du.edu.pk`, SMTP over TLS, `src/lib/mailer.ts`) using settings that exist only on Vercel Production; `SMTP_PASS` is a sensitive variable. Never put the SMTP settings in `.env.local` or any file in the repo. Locally nothing is sent and emails stay in the record, unless `MAILPIT_INBOX` is set in `.env.local`: then every email goes to Mailpit on this machine (http://localhost:8025) in that one mailbox, for demonstrations.
- Every link in an email uses the public domain `https://careers.du.edu.pk` (`appUrl()` in `src/lib/email.ts`, from `APP_URL` on Vercel Production), never `du-job-portal.vercel.app`.
- Uploaded files are stored in Postgres (`document_files`), not on disk: Vercel's filesystem doesn't persist. Uploads are capped at 4 MB because Vercel limits request bodies to 4.5 MB.
- Logo: `portal/public/du-logo.png`. Deployed on Vercel (project `du-job-portal`, region `sin1`).

## Commands

Run from `portal/`:

- `npm run dev`: dev server on http://localhost:3000 (reads `.env.local`)
- `npm run db:generate`, `npm run db:migrate`: schema changes
- `npm run db:bootstrap`: templates, settings and the first super admin on a fresh database
- `npm run db:reset:dev`: wipe the local database, migrate, load the mock data and bootstrap. Local databases only
- `npm run db:seed:dev`: only the development accounts (below), without mock data. Local databases only
- `npm run db:reset:empty`: wipe the local database and leave only the templates, the settings and `superadmin@du.test` (same development password), for a demo that starts from nothing. Local databases only
- `npm run ads:founding`: load DU's six founding faculty ads as drafts (`-- --publish` puts them live). Works on any database, so check `DATABASE_URL` first
- `npm run lint`, `npm run typecheck`, `npm run build`

Before calling work done: lint, typecheck and build pass. Run `npx next typegen` after adding routes so `PageProps<"/route">` types exist.

## Development data and accounts

`npm run db:reset:dev` rebuilds the local database with mock data (scripts in `portal/scripts/mock/`, entry point `portal/scripts/seed-mock.ts`):

- Six positions at different stages: Assistant Professor, Computer Science (stage 9, evaluation, with a missing evaluation and a reschedule request from a candidate in Seattle); Manager Procurement (stage 4, taking applications, an agency upload and a flagged duplicate); Lecturer, Physics (stage 10, decided, offer accepted, filled); Deputy Registrar (stage 1, waiting for the ED); Associate Professor, Economics (stage 4); Director Information Technology (stage 2).
- 16 applications with documents, reviewer scores, three panels with availability and a conflict of interest, interviews, a faculty talk, evaluations, a signed-off consensus and a Selection Board pack.

`npm run db:seed:dev` (`portal/scripts/seed-dev.ts`) creates only the accounts below, with no positions or applications. Both refuse any host other than localhost, so they can't reach Neon or production. The account list lives in `portal/scripts/dev-accounts.ts` and is shared by both. Never create these accounts on the live site.

Password for every account: `DevPass-2026`

| Role | Email | Person in the mock data | Lands on |
| --- | --- | --- | --- |
| Super admin | superadmin@du.test | Faisal Rehman | /admin |
| Executive Director | ed@du.test | Dr. Sadia Nawaz | /admin |
| HR officer | hr@du.test | Azhar Mahmood | /admin |
| Hiring lead | lead@du.test | Dr. Mehwish Siddiqui (leads Computer Science) | /admin |
| Shortlisting reviewer | reviewer@du.test | Dr. Imran Qadir | /review |
| Panel member | panel@du.test | Prof. Zafar Iqbal (chairs the Computer Science panel) | /panel |
| Selection Board member | board@du.test | Justice (R) Kamran Ali | /board |
| Agency | agency@du.test | Career Pakistan | /agency |
| Candidate | candidate@du.test | Ayesha Khan (Computer Science, talk scheduled) | /me |
| External reviewer (no password) | external.reviewer@du.test | Prof. Lubna Shah | /x/dev-external-reviewer-link-000000 |
| External panelist (no password) | external.panel@du.test | Dr. Kashif Raza (declared a conflict with Usman Tariq) | /x/dev-external-panel-link-0000000000 |

The mock data has more people, all `@du.test` with the same password: for example shumaila.hr@du.test (HR), dean.science@du.test (hiring lead for Physics and Economics), farah.javed@du.test (panel), board.member@du.test, and candidates such as bilal.ahmed@du.test and omar.farooq@du.test.

The production super admin (`admin@du.edu.pk`) is separate; its password is only in the git-ignored `portal/.admin-credentials`.

## Conventions

- Copy in plain English and sentence case. Never use an em dash or en dash anywhere: copy, code, comments or docs.
- Follow the product type scale in THEME.md: body `text-base` (14 px), small text `text-sm` (13 px, the minimum), page titles `text-2xl` (20 px). No arbitrary pixel sizes. Inter only, no other fonts, no icon set beyond Lucide, no UI libraries.
- Navigation is defined once in `src/components/layout/nav-items.ts`: sidebar sections, the tabs inside each, which roles see them, and what the search popup can open. A new staff page goes into a section there (and into the matching route group under `app/(portal)/admin/`), not straight into the sidebar.
- Home pages lead with a to-do list (`components/dashboard/role-todo.tsx`) whose rows carry the action inline. Every card and stat box gets an icon. The staff dashboard has three tabs: To do, Calendar and Positions.
- No shadows. Create and edit actions open in popups; any form longer than about six fields is a `Wizard`, except the application form and the quick ad form, which are one page; a table is a `TableCard`, never a table inside a card; reports lead with charts. THEME.md has the detail.
- Build screens from `src/components/ui` (cards, buttons, fields, tables, badges) rather than restyling raw elements, so the look stays consistent. Corners stay small (4 px controls, 6 px cards). Every text input and textarea gets a placeholder with an example value.
- Every screen works at 375 px wide: forms stack, tables scroll sideways, buttons wrap.
- Lists in forms use `ListInput` (`components/ui/list-input.tsx`), never a "one per line" textarea. It sends one value with an entry per line, read with `lines()`.
- Every form uses `ActionForm` or `Wizard` with a server action that returns `done()` or `fail()` from `src/lib/action-state.ts`. Destructive steps use `ConfirmButton`.
- After every create, update or delete, the screen behind the form is already up to date when the popup closes. Wrap the action body in `safe()`, which calls `refresh()` from `next/cache` on success, so the fresh page comes back in the same response as the result. An action that can't use `safe()` calls `refresh()` itself.
- Every database call is async and must be awaited. ESLint enforces it (`no-floating-promises` with `checkThenables`, `no-misused-promises`): a Drizzle query that isn't awaited never runs, and an async callback in `.some()` or `.filter()` always counts as true.
- Every server action re-checks the user (`assertUser(roles)`) and their access (`canManagePosition`, `canViewApplication`), validates input, calls `audit()`, and revalidates what it changed. The audit log is append-only (database triggers).
- Candidates never see internal notes, scores or panel comments. Panel members see only their assigned, non-conflicted candidates (`panelApplicationIds`).
- Times are stored as UTC ISO strings and shown in PKT, plus the candidate's own zone where it differs (`formatDual`).
- Applying is one page (`components/candidate/apply-form.tsx`): personal information (name, father's name, CNIC or passport, phone, field), education (university and years for Bachelors, Masters and PhD), current job or "not working", CV, the ad's written questions typed as text, and two references. Ask for nothing else: no photo, CNIC copy, certificates or profile steps. The details' fields and checks are in `src/lib/candidate-details.ts` and `components/candidate/detail-fields.tsx`, shared with My profile. Reviewers and panel members never see a CNIC or passport number (`showIdNumber={false}` on `ProfileView`). It saves as people type (`useAutosave`, which calls the server action directly) and says nothing unless a save fails. Older applications and agency uploads may still hold a full profile, so staff pages show those sections only when they have something in them.
- Approvals are off by default (`approvalsRequired()` in `src/lib/workflow.ts`, the `approvals_required` setting, a checkbox under Administration, Settings). Off: a super admin or HR writes and publishes an ad in one popup and applications go straight to shortlisting. On: the HR and ED approval steps come back. Any new approval step must check this setting.
- Sorting applications into lists never emails anyone. Shortlisted candidates are emailed only when someone presses the button that says so.
- The public ad page shows the ad text and an Apply card, nothing else. Ad text is plain text drawn by `AdvertBody`: a blank line starts a new block, a first line ending in a colon is a heading, lines starting with a bullet or hyphen are a list.
- An ad with no closing date is on a rolling basis, stored as `ROLLING_CLOSING` (`src/lib/closing.ts`). Show closing dates through `closingText`, never the raw date.
- Phones and CNICs are stored formatted ("+92 300 1234567", "12345-1234567-1") through `cleanPhone` and `formatCnic` in `src/lib/phone.ts`; forms use `PhoneInput` and `CnicInput`.
- Rubric criteria are all scored 0 to 10 (`SCORE_MAX`); only the weights vary. Candidates never see a post's grade or number of posts.
- Panels (E4): HR offers slots and sends the poll, picks the meeting time (members get a calendar invitation and confirm or say they can't), and the daily cron nudges anyone who hasn't answered (`src/lib/panels.ts`). Each panel has one message thread; every message is emailed to everyone else on it with a link back to reply in the portal (external members through their secure link, which takes `?next=`).
- A new email template goes in `scripts/defaults.ts` and in a migration that inserts it with `ON CONFLICT DO NOTHING`, so databases that already exist get it.
- Status changes the candidate sees go through `setApplicationStatus`, which records history and emails them. Stage moves go through `setStage`, which feeds the time-to-hire report.
- No mock or demo data in the database. Test on the Neon `dev` branch, and reset it from `main` afterwards (`neonctl branches reset dev --parent`).
- Git author for this repo is set locally (`TalalMajeed`). Commit or push only when asked.
