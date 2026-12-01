/** Where to send someone after sign-in. Only paths inside this site are accepted. */
export function safeNext(next: string | null | undefined, fallback: string) {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}

/** Adds the return path to a link such as /login or /register, when there is one. */
export function withNext(path: string, next: string | null | undefined) {
  const to = safeNext(next, "");
  if (!to) return path;
  return `${path}${path.includes("?") ? "&" : "?"}next=${encodeURIComponent(to)}`;
}

/** Request header the proxy uses to tell pages which path was asked for. */
export const PATH_HEADER = "x-du-path";
