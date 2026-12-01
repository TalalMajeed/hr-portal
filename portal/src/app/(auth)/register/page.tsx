import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { ROLE_HOME, TIMEZONES } from "@/lib/constants";
import { safeNext, withNext } from "@/lib/return-to";
import { registerAction } from "@/actions/auth";
import { AuthCard } from "@/components/layout/auth-card";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : "", "");
  const user = await getUser();
  if (user) redirect(next || ROLE_HOME[user.role]);
  return (
    <AuthCard
      wide
      title="Create an account"
      description={
        next.startsWith("/me/apply/")
          ? "Create your account to apply. After you verify your email, we'll take you straight to the application."
          : "One profile for every DU application. You'll verify your email before you can apply."
      }
      footer={
        <>
          Already registered? <Link href={withNext("/login", next)}>Sign in</Link>
        </>
      }
    >
      <RegisterForm action={registerAction} timezones={TIMEZONES} next={next} />
    </AuthCard>
  );
}
