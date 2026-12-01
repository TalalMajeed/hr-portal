import Link from "next/link";
import {
  Atom,
  BookOpen,
  Building2,
  Calculator,
  CalendarClock,
  Cpu,
  FlaskConical,
  GraduationCap,
  Landmark,
  Palette,
  ScrollText,
  ShoppingCart,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/components/ui/cn";

const DEPARTMENT_ICONS: [RegExp, LucideIcon][] = [
  [/math|statistic/i, Calculator],
  [/physic/i, Atom],
  [/computer|computing|software|information technology|\bit\b/i, Cpu],
  [/econom/i, TrendingUp],
  [/biolog|chemi|science/i, FlaskConical],
  [/art|design/i, Palette],
  [/financ|account/i, Landmark],
  [/procure|supply/i, ShoppingCart],
  [/human resource|\bhr\b/i, Users],
  [/registrar|record|exam/i, ScrollText],
  [/library|literature|english/i, BookOpen],
];

/** Colour pairs in DU's palette: teal family for most, sand for variety. */
const PALETTES: [string, string, string][] = [
  ["#005f5f", "#0a9590", "#7fd1cc"],
  ["#0b4f63", "#11808f", "#8fd3db"],
  ["#1f4d45", "#2f7d6d", "#a6dccd"],
  ["#6b4c16", "#b8862f", "#f0d79c"],
  ["#243b53", "#3c6e8f", "#a9cde0"],
];

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Generated header art for a position: a pattern and colours that stay the same for the same post. */
export function PositionArt({ seed, department, type, className }: { seed: string; department: string; type: string; className?: string }) {
  const h = hash(`${seed}:${department}`);
  const [dark, mid, light] = PALETTES[hash(department) % PALETTES.length];
  const pattern = h % 4;
  const Icon = DEPARTMENT_ICONS.find(([re]) => re.test(department))?.[1] ?? (type === "faculty" ? GraduationCap : Building2);
  const gid = `g${h}`;
  const shift = (h >> 4) % 60;

  return (
    <div className={cn("relative h-40 overflow-hidden", className)} aria-hidden>
      <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={dark} />
            <stop offset="1" stopColor={mid} />
          </linearGradient>
        </defs>
        <rect width="320" height="160" fill={`url(#${gid})`} />
        {pattern === 0 &&
          [0, 1, 2, 3, 4].map((i) => (
            <circle key={i} cx={250 + shift / 2} cy={30} r={26 + i * 24} fill="none" stroke={light} strokeOpacity={0.28 - i * 0.04} strokeWidth="1.5" />
          ))}
        {pattern === 1 &&
          Array.from({ length: 14 }, (_, i) => (
            <line key={i} x1={i * 28 - 70 + shift} y1="160" x2={i * 28 + 70 + shift} y2="0" stroke={light} strokeOpacity="0.18" strokeWidth="8" />
          ))}
        {pattern === 2 &&
          Array.from({ length: 10 }, (_, r) =>
            Array.from({ length: 16 }, (_, c) => (
              <circle key={`${r}-${c}`} cx={c * 20 + 10} cy={r * 16 + 8} r={((r + c + shift) % 3) + 1} fill={light} fillOpacity="0.35" />
            )),
          )}
        {pattern === 3 &&
          [0, 1, 2].map((i) => (
            <path
              key={i}
              d={`M0 ${100 + i * 18} C 80 ${50 + i * 18 + shift / 2}, 160 ${150 + i * 10}, 320 ${60 + i * 22}`}
              fill="none"
              stroke={light}
              strokeOpacity={0.3 - i * 0.07}
              strokeWidth="2"
            />
          ))}
        <circle cx={292} cy={150} r={70} fill={light} fillOpacity="0.12" />
      </svg>
      <span className="absolute bottom-4 left-4 flex size-12 items-center justify-center rounded-lg bg-white/15 text-white ring-1 ring-inset ring-white/25 backdrop-blur-sm">
        <Icon className="size-6" />
      </span>
    </div>
  );
}

type Props = {
  code: string;
  title: string;
  type: string;
  department: string;
  grade?: string;
  posts?: number;
  closing: string;
  closingRelative?: string;
};

/** An open position as a card with generated art, used on the home and careers pages. */
export function PositionCard({ code, title, type, department, grade, posts = 1, closing, closingRelative }: Props) {
  return (
    <Link
      href={`/careers/${code}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white text-ink no-underline transition-colors duration-200 ease-du hover:border-teal"
    >
      <PositionArt seed={code} department={department} type={type} />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={type === "faculty" ? "teal" : "sand"}>{type === "faculty" ? "Faculty" : "Administrative"}</Badge>
          {posts > 1 && <Badge>{posts} vacancies</Badge>}
        </div>
        <p className="mt-2.5 text-lg font-semibold leading-snug group-hover:text-teal-dark">{title}</p>
        <p className="mt-0.5 text-base text-muted">
          {department}
          {grade ? ` · ${grade}` : ""}
        </p>
        <p className="mt-auto flex items-center gap-1.5 pt-4 text-sm text-muted">
          <CalendarClock className="size-4 shrink-0" aria-hidden />
          Closes {closing}
          {closingRelative ? ` (${closingRelative})` : ""}
        </p>
      </div>
    </Link>
  );
}
