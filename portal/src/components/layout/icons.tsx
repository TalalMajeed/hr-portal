import {
  BarChart3,
  Bell,
  Briefcase,
  CalendarDays,
  CircleCheck,
  FileText,
  House,
  List,
  Mail,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Upload,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

/** One icon set for the navigation, search and notifications. */
export const ICONS: Record<string, LucideIcon> = {
  home: House,
  briefcase: Briefcase,
  check: CircleCheck,
  calendar: CalendarDays,
  users: Users,
  chart: BarChart3,
  mail: Mail,
  file: FileText,
  upload: Upload,
  shield: ShieldCheck,
  list: List,
  settings: Settings,
  user: User,
  search: Search,
  plus: Plus,
  bell: Bell,
};

export function NavIcon({ name, className = "size-4 shrink-0" }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? House;
  return <Icon className={className} aria-hidden />;
}
