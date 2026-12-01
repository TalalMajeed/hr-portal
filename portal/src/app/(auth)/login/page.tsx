import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogIn } from "lucide-react";
import { getUser } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/constants";
import { safeNext, withNext } from "@/lib/return-to";
import { signInAction } from "@/actions/auth";
import { AuthCard } from "@/components/layout/auth-card";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Notice } from "@/components/ui/notice";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : "", "");
  const user = await getUser();
  if (user) redirect(next || ROLE_HOME[user.role]);
  const applying = next.startsWith("/me/apply/");
  return (
    <AuthCard
      title="Sign in"
      description="Candidates, DU staff, agencies and Selection Board members sign in here."
      footer={
        <>
          New to DU careers? <Link href={withNext("/register", next)}>Create an account</Link>
        </>
      }
    >
      {sp.reset && <Notice tone="success" className="mb-4">Password changed. Sign in with your new password.</Notice>}
      {sp.verified && <Notice tone="success" className="mb-4">Email verified. You can sign in now.</Notice>}
      {sp.link === "invalid" && <Notice tone="error" className="mb-4">That secure link has expired or was replaced. Ask DU HR for a new one.</Notice>}
      {next && !sp.verified && !sp.reset && (
        <Notice tone="info" className="mb-4">
          {applying ? "Sign in to start your application. We'll take you straight to it." : "Sign in to continue. We'll take you back to the page you asked for."}
        </Notice>
      )}
      <ActionForm action={signInAction} className="grid gap-4">
        <input type="hidden" name="next" value={next} />
        <Field label="Email" htmlFor="email">
          <Input placeholder="name@example.com" id="email" name="email" type="email" autoComplete="email" required autoFocus />
        </Field>
        <Field label="Password" htmlFor="password">
          <Input placeholder="Your password" id="password" name="password" type="password" autoComplete="current-password" required />
        </Field>
        <SubmitButton pendingText="Signing in…" className="w-full">
          <LogIn aria-hidden /> Sign in
        </SubmitButton>
        <Link href="/forgot" className="justify-self-center text-base font-medium text-teal no-underline hover:underline">
          Forgot password?
        </Link>
      </ActionForm>
    </AuthCard>
  );
}
