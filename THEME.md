# DU Job Portal theme

A modern product UI in Daanish University's colours. The brand teal, sand and logo come from du.edu.pk; the type scale, spacing and components follow a standard product style (compact, neutral, readable), not the marketing site. Use these tokens; don't invent new colours or sizes. They live in `portal/src/app/globals.css`.

## Logo

- File: `portal/public/du-logo.png` (1057 × 367, transparent PNG, black artwork: Urdu wordmark above "Daanish University").
- Use it in the header at 32 px tall (28 px on phones), left-aligned, linking to the home page. Alt text: "Daanish University".
- Black artwork only works on light backgrounds. On the dark teal footer, use the text name "Daanish University" (or a white version of the logo if DU supplies one); never recolour the PNG with CSS filters on a busy background.

## Colours

Teal is the one accent on a neutral UI.

| Token | Value | Use |
| --- | --- | --- |
| `teal` | `#008080` | Primary buttons, links, active tab underline, focus ring |
| `teal-dark` | `#006666` | Primary hover, accent text on tints, footer and hero bands |
| `tint` | `#E6F2F2` | Selected nav item, teal badges, info notices |
| `sand` | `#D4A24C` | Secondary accent, sparingly (badges, chart series); never text on white |
| `ink` | `#111827` | Headings and body text |
| `muted` | `#5B6472` | Secondary text, labels, captions |
| `placeholder` | `#6B7280` | Input placeholders |
| `line` | `#E3E6EB` | Card, input, table and divider borders |
| `hairline` | `#EEF0F3` | Dividers inside cards and lists |
| `off` | `#F7F8FA` | App background behind cards, table headers, hover fills |

Status colours: success `#15803D`, warning `#B45309`, danger `#C81E1E`. Each status (and teal and sand) has a pale tint and a slightly darker line for badge and notice backgrounds and borders (`--du-<status>-tint`, `--du-<status>-line`). Pair every status colour with a word; colour is never the only signal.

Contrast (WCAG AA): ink on white 17.7:1, muted 6.0:1, teal-dark 6.8:1 (5.9:1 on tint), teal 4.8:1, placeholder 4.8:1.

Light only for now.

## Typography

Inter for everything, including headings. No serif.

| Role | Class | Size / line height | Weight |
| --- | --- | --- | --- |
| Small text, meta, table headers, badges, helper text | `text-sm` (`text-xs` is the same) | 13 / 20 px | 400 to 500 |
| Body, table cells, buttons, nav, inputs on desktop | `text-base` | 14 / 20 px | 400 to 500 |
| Inputs on phones | `text-[16px] sm:text-base` | 16 px | 400 |
| Card titles | `text-[15px] font-semibold` (CardHeader) | 15 / 24 px | 600 |
| Card or list item titles | `text-lg` | 16 / 24 px | 600 |
| Section headings | `text-xl` | 18 / 26 px | 600 |
| Page titles (PageHeader, auth cards) | `text-2xl tracking-tight` | 20 / 28 px | 600 |
| Figures in stat cards | `text-3xl tracking-tight` | 24 / 32 px | 600 |
| Public page titles | `text-3xl` to `text-4xl` | 24 to 30 px | 600 |
| Home page hero only | `text-4xl sm:text-5xl` | 30 to 36 px | 600 |

Nothing is smaller than 13 px. Never use arbitrary pixel sizes except the two above (15 px card titles, 16 px phone inputs). Numbers that compare use `tabular-nums`. Keep reading text to about 70 characters wide.

## Shape and depth

- Radius: kept small and square-ish. 4 px (`rounded-lg`) for buttons, inputs, notices, nav items and small panels; 6 px (`rounded-xl`) for cards, tables and empty states; 3 px (`rounded-md`) for badges and counters; full round only for avatars and dots. The radius tokens in `globals.css` set these, so the class names stay the same if the values change.
- No shadows anywhere. Cards are white with a 1 px `line` border; linked cards change their border to teal on hover. Menus and popups get a border, and popups a dimmed backdrop. The only `box-shadow` allowed is the inset one that thickens an input's border on focus.

## Buttons

`Button`, `ButtonLink`, `ButtonAnchor` and `SubmitButton` in `components/ui`. Medium is 36 px tall (`h-9`, 14 px text, 14 px side padding); small is 32 px (`h-8`, 13 px). Weight 500, radius 4 px, 16 px icons with a 6 px gap.

| Variant | Look | Use |
| --- | --- | --- |
| `primary` | Teal fill, white text, darker on hover | The one main action on a screen |
| `secondary` | White, `line` border, ink text, grey on hover | Other actions |
| `ghost` | No border, muted text, grey fill on hover | Low-emphasis actions, toolbars |
| `danger` | White, red text, red tint on hover | Destructive actions (always behind `ConfirmButton`) |
| `light`, `inverse` | For dark teal bands only | Hero and footer |

## Forms

Inputs and selects are 36 px tall on desktop (40 px on phones), radius 4 px, `line` border, no shadow. Every text input and textarea has a placeholder showing an example value ("For example: Mathematics", "+92 300 1234567") or a short instruction; date pickers are the only exception, because browsers don't show placeholders there. Focus: the border turns teal and thickens to 2 px on the inside. No outer ring or halo around fields. Labels 13 px medium above the field, hints 13 px muted below, errors 13 px medium in danger red. Checkboxes and radios are 16 px in teal.

A list of short entries (written questions, duties, skills, qualifications, ranks) is a `ListInput`: one box per entry, a bin to remove it, an "Add question" style button under the list, and a Required tick where an entry can be optional. Never ask people to write one item per line or to type a symbol that means something.

Phone numbers and CNICs format themselves as people type (`PhoneInput`, `CnicInput`): a phone becomes "+92 300 1234567", with the country read from the code (or from the browser's time zone for a local number starting 0) and its two-letter code shown muted at the right of the field; a CNIC gets its dashes, "12345-1234567-1". Forms that save as people type say nothing while they save; only a failed save shows a line, in danger red.

## Focus

Buttons, links and other controls: `outline: 2px solid` teal, `outline-offset: 2px` on `:focus-visible` (keyboard focus only). Text fields, selects and textareas don't get the outline; they show focus with the teal border described under Forms. Never remove focus styles altogether.

## Layout

- Signed-in app: a 240 px white sidebar with the logo, one item per section (36 px tall, 16 px icon, 14 px medium text, muted; the current section on `tint` in `teal-dark`) and the user with initials at the foot. It collapses to a 60 px icon rail with a toggle; the choice is kept in the `du_sidebar` cookie. Below 1024 px the sidebar becomes a menu in the title bar.
- Sections, not pages, go in the sidebar: Dashboard, Hiring, Reports, Communication, Administration for staff. A section's pages are tabs across the top of the page (for example Positions, Approvals, Schedule, Panelists under Hiring), with counts where something waits. The list lives in `src/components/layout/nav-items.ts`.
- Title bar (56 px, translucent white, on every signed-in page): search on the left, opening a popup that finds pages and, for staff, positions and candidates (also with Cmd+K or Ctrl+K); notifications bell on the right with the unread count and the latest messages.
- Home pages open with a "To do" list for that role: each row has an icon, what to do, and the action right there (approve, send reminders, accept, confirm, upload), so the common jobs take one click.
- The staff dashboard is stat boxes, then three tabs (`DashTabs`, `/admin?tab=`): To do (with "Done recently" from the person's own audit entries beside it), Calendar (`MonthCalendar`: a month grid in PKT with sessions in teal, reschedule requests in amber and advert closing dates in sand, plus the next 7 days) and Positions (where each position is). Each stat box links to its tab.
- Every box has an icon. Card, table and popup headings (`CardHeader`, `TableCard`, `Modal`, all through `HeaderText`) put an 18 px Lucide icon in the title line, in the title's ink colour with no tile behind it, and the description starts below at the icon's left edge. `Notice` with a title does the same. Stat boxes keep the small tinted tile (`IconTile`).
- Content sits on the `off` background, max width 1152 px, 32 px side padding (16 px on phones), 24 to 32 px from the top.
- Page anatomy: breadcrumbs, then the 20 px title with one line of description, actions on the right. Section tabs are underlined text tabs with counts.
- Public pages: 56 px translucent white header; the home hero is the campus photo (`public/campus.jpg`) under an even dark neutral overlay with the heading, text and buttons centred; teal footer. The home page is also the list of open positions: a search card (search, area, category, closing), then "Results 1 to 25 of N" with `Pagination`, then `OpeningsTable`: one row per opening (title, department, category, posted, closes) with sortable column headings, a light `off` fill on alternate rows, and the whole row opening the post. On phones the department and category move under the title. `/careers` redirects there.
- Sign-in, registration and password pages (`app/(auth)`) have no site header or footer: the campus photo with the logo and three points fills the left side from 1024 px up, and the form sits on white on the right. Links under the form are teal and centred.
- A position's public page puts the title across the top, then two columns that start level: the description cards on the left and an Apply card on the right (closing date, what you'll need, the button). On phones the Apply card comes first.
- Tables: 13 px muted header on `off`, 14 px rows separated by hairlines, numbers right-aligned. A table is never placed inside a card: use `TableCard`, where the title strip and the rows share one border. Keep tables to what fits at 1280 px by merging related columns into one cell (name over number, list badge beside status); on phones they scroll sideways inside their own box.
- Reports opens on Applications, a filterable list of every application, with tick boxes and an Export Selected button at the top (the whole filtered list when nothing is ticked). The other reports lead with stat boxes and charts (`components/charts`: plain CSS bars with value labels, funnel, split bars; chart teal `#008f8f` with sand `#d4a24c` as the second series), then the full figures as a `TableCard` with the export buttons.
- Long lists are grouped rather than flat: the email record groups by day, type or recipient in collapsible blocks. Things people pick from (templates) are card grids.
- Spacing on a 4 px grid: 16 px inside cards and between cards, 24 px between page sections.

## Popups and step-by-step forms

- Creating or editing something opens a popup (`Modal`, or `DialogButton` for a button that opens one); no create forms sit inline beside a list. Popups have an icon in the title line, a title, a close button, a dimmed backdrop, and close with Esc or a click outside. On phones they are sheets from the bottom.
- Any form longer than about six fields is a `Wizard`: one small step at a time, a thin segmented progress line at the top (no step counter, no icon strip, no tagline under the popup title), each step validated before moving on, a review of everything entered, then one button to finish. It works in a popup or on a page. The candidate application, sign-up and the quick ad form are single pages instead, because they ask for little. If the server rejects the submit, the wizard jumps to the step with the problem and keeps what was typed.
- Either/or choices in a wizard are `ChoiceCards`: radio inputs drawn as cards with an icon, a title and a one-line description.
- A long page of separately saved parts (ToRs, JD, criteria and rubric) is `StepSections`: a step list on the left with ticks for finished parts, one part on screen at a time.
- Popups open with a 160 ms backdrop fade and the panel rising 10 px over 220 ms (`overlay-in`, `pop-in`, `sheet-in` in `globals.css`). The search popup is rendered on `document.body`, because inside the blurred title bar its backdrop would only cover the bar.

## Motion

- Easing `cubic-bezier(0.23, 1, 0.32, 1)` for buttons, cards and inputs (150 to 200 ms); `cubic-bezier(0.4, 0, 0.2, 1)` at 150 ms for colour changes on links.
- Animate colour, transform and opacity only. Under `prefers-reduced-motion`, drop the lift and press scale.

## Tokens in code

Everything above is defined once in `portal/src/app/globals.css`: colours under `:root` and `@theme inline`, and the type scale and radii under `@theme`. Tailwind classes (`text-base`, `bg-tint`, `border-line`, `rounded-xl`) read from there, so change a token in that file rather than overriding it in a component.

## Emails and printed documents

- Emails are HTML in the portal's look (`src/lib/email-html.ts`): the DU logo on the `off` page, a white card with a `line` border and a 3 px teal top edge, the subject as the heading, links on their own line as teal buttons labelled by where they go ("Verify my email", "Mark my availability", "Read and reply"), "Label: value" lines as a small table, and a muted footer with careers.du.edu.pk. Tables and inline styles only, because that is what mail apps render. The plain text goes with it.
- Every printed document (the letterhead pages: adverts, the Selection Board pack, reports) and the advert image carry the DU logo as a faded watermark in the middle of the page, at about 7 percent opacity behind the text. On paper it repeats on every page.
