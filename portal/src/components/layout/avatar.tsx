/** The person's picture in the sidebar and menu: their passport photograph, or their initials. */
export function Avatar({ initials, photoUrl }: { initials: string; photoUrl?: string }) {
  if (photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photoUrl} alt="" width={32} height={32} className="size-8 shrink-0 rounded-full border border-line object-cover object-top" />;
  }
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tint text-sm font-semibold text-teal-dark" aria-hidden>
      {initials}
    </span>
  );
}
