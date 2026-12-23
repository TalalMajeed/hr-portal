import { ImageResponse } from "next/og";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { adverts, positions } from "@/lib/db/schema";
import { getUser } from "@/lib/auth";
import { canManagePosition } from "@/lib/access";
import { closingDate, isRolling } from "@/lib/closing";

/** B5: a 1200 by 1200 image of the ad for LinkedIn and social media. Public once published. */
export async function GET(request: Request, ctx: RouteContext<"/api/advert/[id]/image">) {
  const { id } = await ctx.params;
  const p = (await db.select().from(positions).where(eq(positions.id, Number(id))))[0];
  const ad = p && (await db.select().from(adverts).where(eq(adverts.positionId, p.id)))[0];
  if (!p || !ad) return new Response("Not found", { status: 404 });
  const user = await getUser();
  if (ad.status !== "published" && !(user && canManagePosition(user, p))) return new Response("Not found", { status: 404 });

  // Public files aren't bundled with serverless functions, so fetch the logo over HTTP.
  const logo = Buffer.from(await (await fetch(new URL("/du-logo.png", request.url))).arrayBuffer());
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div style={{ position: "relative", width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#ffffff", fontFamily: "sans-serif" }}>
        {/* The faded DU logo behind the text, as on every printed DU document. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} width={900} height={312} alt="" style={{ position: "absolute", left: 150, top: 560, opacity: 0.07 }} />
        <div style={{ display: "flex", padding: "56px 72px 36px", borderBottom: "6px solid #008080" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoSrc} width={330} height={115} alt="" />
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "56px 72px", gap: 24 }}>
          <div style={{ fontSize: 34, color: "#008080", fontWeight: 700 }}>We are hiring</div>
          <div style={{ fontSize: 76, color: "#1f2933", fontWeight: 700, lineHeight: 1.1 }}>{p.title}</div>
          <div style={{ fontSize: 38, color: "#4b5563" }}>{p.department}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#005c5c", color: "#ffffff", padding: "40px 72px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontSize: 30 }}>{isRolling(ad.closingAt) ? "Apply online" : "Apply online by"}</div>
            <div style={{ fontSize: 44, fontWeight: 700 }}>{closingDate(ad.closingAt)}</div>
          </div>
          <div style={{ fontSize: 34 }}>careers.du.edu.pk</div>
        </div>
      </div>
    ),
    { width: 1200, height: 1200 },
  );
}
