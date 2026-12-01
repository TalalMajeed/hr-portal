import { redirect } from "next/navigation";

/** The list of open positions lives on the home page now. Old links and filters still work. */
export default async function CareersPage({ searchParams }: PageProps<"/careers">) {
  const sp = await searchParams;
  const params = new URLSearchParams();
  for (const key of ["q", "dept", "type", "closes", "page"]) {
    const v = sp[key];
    if (typeof v === "string" && v) params.set(key, v);
  }
  const qs = params.toString();
  redirect(`/${qs ? `?${qs}` : ""}#positions`);
}
