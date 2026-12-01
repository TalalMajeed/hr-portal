import type { ReactNode } from "react";
import {
  Award,
  BarChart3,
  Briefcase,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  Clock,
  Copy,
  FileText,
  Filter,
  Globe,
  GraduationCap,
  Handshake,
  Hourglass,
  ListChecks,
  MapPin,
  PieChart,
  Send,
  Timer,
  UserCheck,
  Users,
} from "lucide-react";
import type { Cell, ReportTable } from "@/lib/reports";
import { STAGES } from "@/lib/constants";
import { Stat, StatGrid } from "@/components/ui/stat";
import { EmptyState } from "@/components/ui/empty-state";
import { BarList } from "@/components/charts/bar-list";
import { ChartCard, ChartEmpty, Legend } from "@/components/charts/chart-card";
import { Funnel } from "@/components/charts/funnel";
import { MeterList } from "@/components/charts/meter-list";
import { SegmentedBars } from "@/components/charts/segmented-bar";
import { SERIES, TRACK, fmt } from "@/components/charts/palette";

const n = (v: Cell | undefined) => (typeof v === "number" ? v : Number(v) || 0);
const s = (v: Cell | undefined) => String(v ?? "");
const sum = (rows: Cell[][], i: number) => rows.reduce((t, r) => t + n(r[i]), 0);
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "0%");
const plural = (count: number, one: string, many = `${one}s`) => `${fmt(count)} ${count === 1 ? one : many}`;

function Stack({ children }: { children: ReactNode }) {
  return <div className="grid gap-4">{children}</div>;
}

/** I2: received against shortlisted, one row per post. */
function Summary({ rows }: { rows: Cell[][] }) {
  const received = sum(rows, 4);
  const shortlisted = sum(rows, 5);
  const sorted = [...rows].sort((a, b) => n(b[4]) - n(a[4]));
  return (
    <Stack>
      <StatGrid>
        <Stat label="Positions" value={fmt(rows.length)} icon={<Briefcase />} />
        <Stat label="Applications received" value={fmt(received)} icon={<FileText />} />
        <Stat label="Shortlisted" value={fmt(shortlisted)} hint={`${pct(shortlisted, received)} of those received`} icon={<ListChecks />} />
        <Stat label="Selected" value={fmt(sum(rows, 7))} hint={`${fmt(sum(rows, 6))} not taken forward`} icon={<Award />} tone="success" />
      </StatGrid>
      <ChartCard
        title="Applications by position"
        description="How many applied to each post, and how many of them were shortlisted."
        icon={<BarChart3 />}
        legend={<Legend items={[{ name: "Received", color: SERIES[0] }, { name: "Shortlisted", color: SERIES[1] }]} />}
      >
        {received === 0 ? (
          <ChartEmpty>No applications have been submitted yet.</ChartEmpty>
        ) : (
          <BarList series={["Received", "Shortlisted"]} rows={sorted.map((r) => ({ label: s(r[1]), sublabel: `${s(r[0])}, stage ${s(r[3])}`, values: [n(r[4]), n(r[5])] }))} />
        )}
      </ChartCard>
    </Stack>
  );
}

/** I3: the funnel across all positions, then one small funnel per position. */
function Pipeline({ table }: { table: ReportTable }) {
  const { rows, columns } = table;
  const names = columns.slice(2).map((c) => (c.startsWith("Talk") ? "Talk or 2nd round" : c));
  const totals = names.map((_, i) => sum(rows, i + 2));
  return (
    <Stack>
      <StatGrid>
        <Stat label="Applied" value={fmt(totals[0])} icon={<FileText />} />
        <Stat label="Shortlisted" value={fmt(totals[2])} hint={`${pct(totals[2], totals[0])} of applicants`} icon={<ListChecks />} />
        <Stat label="Offered" value={fmt(totals[6])} icon={<Send />} />
        <Stat label="Joined" value={fmt(totals[7])} hint={`${pct(totals[7], totals[0])} of applicants`} icon={<UserCheck />} tone="success" />
      </StatGrid>
      <ChartCard title="All positions" description="Candidates who reached each step, from application to joining." icon={<Filter />}>
        {totals[0] === 0 ? <ChartEmpty>No applications have been submitted yet.</ChartEmpty> : <Funnel steps={names.map((label, i) => ({ label, value: totals[i] }))} />}
      </ChartCard>
      {rows.length > 1 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <ChartCard key={s(r[0])} title={s(r[1])} description={s(r[0])} icon={<Briefcase />}>
              {n(r[2]) === 0 ? <ChartEmpty>No applications yet.</ChartEmpty> : <Funnel compact steps={names.map((label, i) => ({ label, value: n(r[i + 2]) }))} />}
            </ChartCard>
          ))}
        </div>
      )}
    </Stack>
  );
}

/** I4: each group's sanctioned posts split into filled, in process and vacant. */
function HrSummary({ rows }: { rows: Cell[][] }) {
  const total = rows.find((r) => r[0] === "Total") ?? [];
  const groups = rows.filter((r) => r[0] !== "Total");
  const parts = [
    { name: "Filled", color: SERIES[0] },
    { name: "In process", color: SERIES[1], darkText: true },
    { name: "Vacant", color: TRACK, darkText: true },
  ];
  return (
    <Stack>
      <StatGrid>
        <Stat label="Sanctioned posts" value={fmt(n(total[1]))} icon={<Briefcase />} />
        <Stat label="Filled" value={fmt(n(total[2]))} hint={`${pct(n(total[2]), n(total[1]))} of sanctioned`} icon={<UserCheck />} tone="success" />
        <Stat label="In process" value={fmt(n(total[3]))} icon={<Hourglass />} tone="sand" />
        <Stat label="Vacant" value={fmt(n(total[4]))} icon={<Users />} tone="neutral" />
      </StatGrid>
      <ChartCard title="Sanctioned posts by group" description="Each bar is a group's approved posts, split by where they stand. Bar length compares the two groups." icon={<PieChart />} legend={<Legend items={parts} />}>
        {n(total[1]) === 0 ? (
          <ChartEmpty>No positions have been approved yet.</ChartEmpty>
        ) : (
          <SegmentedBars
            unit="posts"
            rows={groups.map((r) => ({
              label: s(r[0]),
              sublabel: `${plural(n(r[1]), "post")} sanctioned`,
              segments: parts.map((p, i) => ({ ...p, value: Math.max(0, n(r[i + 2])) })),
            }))}
          />
        )}
      </ChartCard>
    </Stack>
  );
}

/** I5: total days per position, and where the days go by stage. */
function TimeToHire({ rows }: { rows: Cell[][] }) {
  const hired = rows.filter((r) => s(r[3]) !== "Not yet");
  const open = rows.filter((r) => s(r[3]) === "Not yet");
  const avgHire = hired.length ? Math.round(hired.reduce((t, r) => t + n(r[2]), 0) / hired.length) : null;
  const longestOpen = open.length ? Math.max(...open.map((r) => n(r[2]))) : null;
  const stageAvg = STAGES.map((st, i) => {
    const vals = rows.map((r) => r[i + 4]).filter((v): v is number => typeof v === "number");
    return { name: st.name, short: st.short, n: st.n, count: vals.length, avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0 };
  });
  const slowest = [...stageAvg].filter((x) => x.count > 0).sort((a, b) => b.avg - a.avg)[0];
  const sorted = [...rows].sort((a, b) => n(b[2]) - n(a[2]));
  return (
    <Stack>
      <StatGrid>
        <Stat label="Average days to hire" value={avgHire === null ? "None yet" : fmt(avgHire)} hint={avgHire === null ? "Counted once an offer is accepted" : `Across ${plural(hired.length, "hired position")}`} icon={<Timer />} />
        <Stat label="Positions hired" value={`${fmt(hired.length)} of ${fmt(rows.length)}`} icon={<UserCheck />} tone="success" />
        <Stat label="Longest still open" value={longestOpen === null ? "None open" : `${fmt(longestOpen)} days`} icon={<Hourglass />} tone="warning" />
        <Stat label="Slowest stage" value={slowest ? slowest.short : "None yet"} hint={slowest ? `Stage ${slowest.n}, ${fmt(Math.round(slowest.avg * 10) / 10)} days on average` : undefined} icon={<Clock />} tone="sand" />
      </StatGrid>
      {rows.length === 0 ? (
        <EmptyState title="No positions yet">Time to hire appears here once a position request is created.</EmptyState>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <ChartCard title="Days per position" description="From the position request to an accepted offer. Open positions count up to today." icon={<CalendarCheck />}>
            <BarList unit="days" dense rows={sorted.map((r) => ({ label: s(r[1]), sublabel: s(r[3]) === "Not yet" ? `${s(r[0])}, still open` : `${s(r[0])}, hired ${s(r[3])}`, values: [n(r[2])] }))} />
          </ChartCard>
          <ChartCard title="Average days in each stage" description="Where the time goes, averaged over the positions that reached the stage." icon={<Clock />}>
            <BarList unit="days" dense rows={stageAvg.map((x, i) => ({ label: `${i + 1}. ${x.name}`, sublabel: x.count ? plural(x.count, "position") : "Not reached yet", values: [Math.round(x.avg * 10) / 10] }))} />
          </ChartCard>
        </div>
      )}
    </Stack>
  );
}

/** I6: where applications come from, and each agency's record. */
function Sources({ rows }: { rows: Cell[][] }) {
  const main = rows.filter((r) => !s(r[0]).startsWith("Agency: "));
  const agencies = rows.filter((r) => s(r[0]).startsWith("Agency: "));
  const total = sum(main, 1);
  const fromAgency = n(main.find((r) => s(r[0]).startsWith("Agency"))?.[1]);
  const legend = <Legend items={[{ name: "Applications", color: SERIES[0] }, { name: "Shortlisted", color: SERIES[1] }]} />;
  return (
    <Stack>
      <StatGrid>
        <Stat label="Applications" value={fmt(total)} icon={<FileText />} />
        <Stat label="From agencies" value={pct(fromAgency, total)} hint={`${plural(fromAgency, "application")}`} icon={<Handshake />} />
        <Stat label="Shortlist rate" value={pct(sum(main, 3), total)} hint={`${fmt(sum(main, 3))} shortlisted`} icon={<ListChecks />} tone="success" />
        <Stat label="Duplicates flagged" value={fmt(sum(main, 6))} icon={<Copy />} tone="warning" />
      </StatGrid>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Where applications come from" description="Applications and shortlisted candidates by source." icon={<Send />} legend={legend}>
          {total === 0 ? (
            <ChartEmpty>No applications have been submitted yet.</ChartEmpty>
          ) : (
            <BarList dense series={["Applications", "Shortlisted"]} rows={main.map((r) => ({ label: s(r[0]).replace(" (all)", ""), sublabel: `${fmt(n(r[5]))} selected`, values: [n(r[1]), n(r[3])] }))} />
          )}
        </ChartCard>
        <ChartCard title="Agency performance" description="Each agency's candidates, and how many made the shortlist." icon={<Building2 />} legend={legend}>
          {agencies.length === 0 ? (
            <ChartEmpty>No agencies have an account yet.</ChartEmpty>
          ) : (
            <BarList
              dense
              series={["Applications", "Shortlisted"]}
              rows={agencies.map((r) => ({ label: s(r[0]).replace("Agency: ", ""), sublabel: `${s(r[7])} shortlisted, ${fmt(n(r[5]))} selected`, values: [n(r[1]), n(r[3])] }))}
            />
          )}
        </ChartCard>
      </div>
    </Stack>
  );
}

/** I7: evaluations handed in against those due, and panels served. */
function PanelActivity({ rows }: { rows: Cell[][] }) {
  const due = sum(rows, 5);
  const submitted = sum(rows, 6);
  const onTime = sum(rows, 7);
  const byDue = [...rows].sort((a, b) => n(b[5]) - n(a[5]));
  const byPanels = [...rows].sort((a, b) => n(b[2]) - n(a[2]));
  return (
    <Stack>
      <StatGrid>
        <Stat label="Panel members" value={fmt(rows.length)} icon={<Users />} />
        <Stat label="Evaluations due" value={fmt(due)} icon={<ClipboardCheck />} />
        <Stat label="Submitted" value={fmt(submitted)} hint={`${pct(submitted, due)} of those due`} icon={<UserCheck />} tone="success" />
        <Stat label="On time" value={pct(onTime, submitted)} hint="Within 48 hours of the session" icon={<Clock />} tone="sand" />
      </StatGrid>
      {rows.length === 0 ? (
        <EmptyState title="No panel members yet">Panel activity appears here once a panel is formed.</EmptyState>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <ChartCard title="Evaluations submitted" description="Each member's submitted evaluations against the number due." icon={<ClipboardCheck />}>
            <MeterList rows={byDue.map((r) => ({ label: s(r[0]), sublabel: s(r[1]), value: n(r[6]), total: n(r[5]), note: n(r[5]) > 0 ? `${fmt(n(r[7]))} on time` : undefined }))} />
          </ChartCard>
          <ChartCard title="Panels served" description="Panels each member accepted, with any they chaired or declined." icon={<Users />}>
            <BarList
              dense
              rows={byPanels.map((r) => ({
                label: s(r[0]),
                sublabel: [n(r[3]) ? `chaired ${fmt(n(r[3]))}` : "", n(r[4]) ? `declined ${fmt(n(r[4]))}` : ""].filter(Boolean).join(", ") || s(r[1]),
                values: [n(r[2])],
              }))}
            />
          </ChartCard>
        </div>
      )}
    </Stack>
  );
}

const DIMENSION_ICONS: Record<string, ReactNode> = {
  Gender: <Users />,
  Province: <MapPin />,
  Domicile: <MapPin />,
  "Highest degree": <GraduationCap />,
  "Country of residence": <Globe />,
};

/** I8: one small chart per dimension, largest group first. */
function Applicants({ rows }: { rows: Cell[][] }) {
  const dims = [...new Set(rows.map((r) => s(r[0])))];
  const of = (d: string) => rows.filter((r) => s(r[0]) === d);
  const total = dims.length ? sum(of(dims[0]), 2) : 0;
  const topOf = (d: string) => of(d).filter((r) => s(r[1]) !== "Not given")[0];
  const known = (d: string) => of(d).filter((r) => s(r[1]) !== "Not given").length;
  if (!rows.length) return <EmptyState title="No applicants yet">The applicant profile appears here once applications are submitted.</EmptyState>;
  const degree = topOf("Highest degree");
  return (
    <Stack>
      <StatGrid>
        <Stat label="Unique applicants" value={fmt(total)} icon={<Users />} />
        <Stat label="Provinces" value={fmt(known("Province"))} icon={<MapPin />} />
        <Stat label="Countries of residence" value={fmt(known("Country of residence"))} icon={<Globe />} />
        <Stat label="Most common degree" value={degree ? s(degree[1]) : "Not given"} hint={degree ? `${s(degree[3])} of applicants` : undefined} icon={<GraduationCap />} tone="sand" />
      </StatGrid>
      <div className="grid gap-4 lg:grid-cols-2">
        {dims.map((d) => (
          <ChartCard key={d} title={d} description={`Applicants by ${d.toLowerCase()}.`} icon={DIMENSION_ICONS[d] ?? <BarChart3 />}>
            <BarList dense rows={of(d).map((r) => ({ label: s(r[1]), values: [n(r[2])], note: s(r[3]) }))} />
          </ChartCard>
        ))}
      </div>
    </Stack>
  );
}

/** The chart view of a report. The full figures follow in ReportFigures. */
export function ReportCharts({ table }: { table: ReportTable }) {
  switch (table.key) {
    case "summary":
      return table.rows.length ? <Summary rows={table.rows} /> : <EmptyState title="No positions yet">Create a position request to see it here.</EmptyState>;
    case "pipeline":
      return table.rows.length ? <Pipeline table={table} /> : <EmptyState title="No positions yet">Create a position request to see it here.</EmptyState>;
    case "hr":
      return <HrSummary rows={table.rows} />;
    case "time":
      return <TimeToHire rows={table.rows} />;
    case "source":
      return <Sources rows={table.rows} />;
    case "panel":
      return <PanelActivity rows={table.rows} />;
    case "applicants":
      return <Applicants rows={table.rows} />;
    default:
      return null;
  }
}
