import { NextResponse, type NextRequest } from "next/server";
import { PATH_HEADER } from "@/lib/return-to";

/**
 * Notes the page someone asked for, so that if they turn out to be signed out the sign-in
 * page can send them back there afterwards. The sign-in check itself stays in the pages.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/admin/:path*", "/me/:path*", "/review/:path*", "/panel/:path*", "/board/:path*", "/agency/:path*", "/account/:path*", "/print/:path*"],
};
