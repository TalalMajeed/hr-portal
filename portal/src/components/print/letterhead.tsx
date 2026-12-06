import Image from "next/image";
import type { ReactNode } from "react";
import { PrintButton } from "./print-button";

/**
 * DU letterhead for every print-ready page: ads, the Selection Board pack and reports.
 * A faded DU logo sits behind the text. It is fixed, so it stays in view on screen and
 * the browser repeats it in the middle of every printed page.
 */
export function Letterhead({ title, subtitle, children, back }: { title: string; subtitle?: ReactNode; children: ReactNode; back?: string }) {
  return (
    <div className="relative isolate mx-auto w-full max-w-[860px] bg-white px-5 py-6 sm:px-10 sm:py-10 print:max-w-none print:p-0">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 flex items-center justify-center">
        <Image src="/du-logo.png" alt="" width={1057} height={367} className="w-[min(70vw,560px)] opacity-[0.07] print:w-[75%]" />
      </div>
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        {back ? (
          <a href={back} className="text-base">
            Back to the portal
          </a>
        ) : (
          <span />
        )}
        <PrintButton />
      </div>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-teal pb-4">
        <Image src="/du-logo.png" alt="Daanish University" width={1057} height={367} className="h-14 w-auto" priority />
        <div className="text-right text-sm text-muted">
          <p>Daanish University</p>
          <p>careers@du.edu.pk · www.du.edu.pk</p>
        </div>
      </header>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight">{title}</h1>
      {subtitle && <div className="mt-1 text-base text-muted">{subtitle}</div>}
      <div className="mt-6">{children}</div>
      <footer className="mt-10 border-t border-line pt-3 text-sm text-muted">Generated {new Date().toLocaleString("en-GB", { timeZone: "Asia/Karachi" })} PKT from the DU Job Portal.</footer>
    </div>
  );
}
