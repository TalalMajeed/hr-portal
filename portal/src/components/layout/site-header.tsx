import Link from "next/link";
import { getUser } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";

export async function SiteHeader() {
  const user = await getUser();
  const links = [{ href: "/#positions", label: "Open positions", icon: "briefcase" }];
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-white/90 backdrop-blur no-print">
      <div className="relative mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1.5 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-lg px-3 py-1.5 text-base font-medium text-muted no-underline transition-colors duration-150 hover:bg-off hover:text-ink">
              {l.label}
            </Link>
          ))}
          {user ? (
            <ButtonLink href={ROLE_HOME[user.role]} size="sm" className="ml-1">
              My dashboard
            </ButtonLink>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-3 py-1.5 text-base font-medium text-muted no-underline transition-colors duration-150 hover:bg-off hover:text-ink">
                Sign in
              </Link>
              <ButtonLink href="/register" size="sm" className="ml-1">
                Create account
              </ButtonLink>
            </>
          )}
        </nav>
        <div className="md:hidden">
          <MobileNav
            items={
              user
                ? [...links, { href: ROLE_HOME[user.role], label: "My dashboard", icon: "home" }]
                : [...links, { href: "/login", label: "Sign in", icon: "user" }, { href: "/register", label: "Create account", icon: "user" }]
            }
          />
        </div>
      </div>
    </header>
  );
}
