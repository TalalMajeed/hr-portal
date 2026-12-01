import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, BellRing, Briefcase, FileCheck2 } from "lucide-react";
import { Logo } from "@/components/layout/logo";

const POINTS = [
  { icon: Briefcase, text: "Faculty and administrative posts in one place" },
  { icon: FileCheck2, text: "One profile, reused for every application" },
  { icon: BellRing, text: "Status, interview invitations and messages from DU HR" },
];

/** Sign-in, registration and password pages: campus photo on one side, the form on the other. No site header or footer. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main id="main" className="grid flex-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <aside className="relative isolate hidden overflow-hidden bg-[#1b2a30] text-white lg:sticky lg:top-0 lg:block lg:h-dvh">
        <Image src="/campus.jpg" alt="" fill priority sizes="55vw" className="-z-20 object-cover object-[center_40%]" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0b1418]/95 via-[#0b1418]/65 to-[#0b1418]/20" aria-hidden />
        <div className="flex h-full flex-col justify-between p-10 xl:p-14">
          <span className="inline-flex self-start rounded-lg bg-white px-3.5 py-2.5">
            <Logo className="h-9 w-auto" />
          </span>
          <div>
            <p className="max-w-[18ch] text-4xl font-semibold tracking-tight">Build a new university with us</p>
            <p className="mt-3 max-w-[46ch] text-lg text-white/85">
              Daanish University is hiring founding faculty across the disciplines and the people who run the university behind them.
            </p>
            <ul className="mt-8 grid gap-3">
              {POINTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-base text-white/90">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/15 ring-1 ring-inset ring-white/25">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col bg-white">
        <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <span className="lg:invisible">
            <Logo />
          </span>
          <Link href="/#positions" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-base font-medium text-muted no-underline transition-colors duration-150 hover:bg-off hover:text-ink">
            <ArrowLeft className="size-4" aria-hidden /> Open positions
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8">{children}</div>
      </div>
    </main>
  );
}
