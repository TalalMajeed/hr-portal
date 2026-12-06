import { requireUser } from "@/lib/auth";

/** Each candidate page other than the profile also calls requireReadyCandidate, because layouts don't run again on in-app navigation. */
export default async function CandidateLayout({ children }: LayoutProps<"/me">) {
  await requireUser(["candidate"]);
  return children;
}
