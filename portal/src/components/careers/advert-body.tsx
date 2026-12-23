import { Fragment, type ReactNode } from "react";

const BULLET = /^[•*-]\s+/;

/**
 * The ad as people read it. The text stays plain so anyone can edit it: a blank line starts a
 * new block, a line ending in a colon at the top of a block is its heading, and lines starting
 * with "•" or "-" are a list.
 */
export function AdvertBody({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, "\n").split(/\n\s*\n/).map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean)).filter((b) => b.length);
  return (
    <div className="grid max-w-[70ch] gap-4 text-base leading-relaxed text-ink">
      {blocks.map((lines, i) => {
        const heading = lines[0].endsWith(":") && lines[0].length <= 60 && !BULLET.test(lines[0]) && lines.length > 1;
        const rest = heading ? lines.slice(1) : lines;
        const parts: ReactNode[] = [];
        for (let n = 0; n < rest.length; n++) {
          if (!BULLET.test(rest[n])) {
            parts.push(<p key={n}>{rest[n]}</p>);
            continue;
          }
          const items: string[] = [];
          const start = n;
          while (n < rest.length && BULLET.test(rest[n])) items.push(rest[n++].replace(BULLET, ""));
          n--;
          parts.push(
            <ul key={start} className="grid gap-1.5">
              {items.map((item, k) => (
                <li key={k} className="flex gap-2.5">
                  <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-teal" aria-hidden />
                  <span>{item}</span>
                </li>
              ))}
            </ul>,
          );
        }
        return heading ? (
          <section key={i} className="grid gap-2">
            <h2 className="text-lg font-semibold">{lines[0].slice(0, -1)}</h2>
            {parts}
          </section>
        ) : (
          <Fragment key={i}>{parts}</Fragment>
        );
      })}
    </div>
  );
}
