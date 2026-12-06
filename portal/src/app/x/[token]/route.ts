import { NextResponse } from "next/server";
import { signInWithLink } from "@/actions/auth";
import { ROLE_HOME } from "@/lib/constants";
import { safeNext } from "@/lib/return-to";

/** Secure link for external reviewers and panelists (no password needed). `next` picks the page to open. */
export async function GET(request: Request, ctx: RouteContext<"/x/[token]">) {
  const { token } = await ctx.params;
  const user = await signInWithLink(token);
  const next = safeNext(new URL(request.url).searchParams.get("next"), "");
  const url = new URL(user ? next || ROLE_HOME[user.role] : "/login?link=invalid", request.url);
  return NextResponse.redirect(url);
}
