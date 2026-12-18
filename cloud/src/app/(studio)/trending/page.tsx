import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { requireOperator } from "@/lib/auth";
import { errorMessage } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { findTrending } from "@/services/trending";
import { makeFromTrendAction } from "./actions";

export const metadata: Metadata = { title: "Trending" };

export default async function TrendingPage({ searchParams }: { searchParams: Promise<{ channel?: string; q?: string }> }) {
  await requireOperator();
  const { channel, q = "" } = await searchParams;
  const channels = await prisma.channel.findMany({
    where: { oauthRefreshTokenEnc: { not: null } },
    select: { id: true, name: true },
  });

  let data: Awaited<ReturnType<typeof findTrending>> | null = null;
  let error = "";
  if (channel) {
    try {
      data = await findTrending(channel, q);
    } catch (e) {
      error = errorMessage(e);
    }
  }
  const field = "rounded-md border bg-background px-3 py-2 text-sm";

  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold">Trending (last 7 days, India)</h1>
      {channels.length === 0 ? <p>Connect a YouTube channel first (Channels page).</p> : null}
      <form className="flex flex-wrap gap-2">
        <select name="channel" defaultValue={channel} className={field}>
          {channels.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <input name="q" defaultValue={q} placeholder="Topic (blank = channel niche)" className={field} />
        <Button type="submit">Search</Button>
      </form>
      {error ? <p className="text-red-500">{error}</p> : null}
      {data && data.videos.length === 0 ? <p>No videos found.</p> : null}
      {data?.keywords.length ? <p className="text-sm text-muted-foreground">Common tags: {data.keywords.join(", ")}</p> : null}
      {data?.videos.map((v) => (
        <div key={v.id} className="glass grid gap-2 rounded-xl border p-3">
          <a href={`https://youtu.be/${v.id}`} target="_blank" rel="noreferrer" className="font-medium hover:underline">{v.title}</a>
          <p className="text-sm text-muted-foreground">
            {v.channel} · {v.views.toLocaleString("en-IN")} views · {v.viewsPerHour.toLocaleString("en-IN")}/hour
          </p>
          <form action={makeFromTrendAction} className="flex gap-2">
            <input type="hidden" name="channelId" value={channel} />
            <input type="hidden" name="topic" value={v.title} />
            <Button type="submit" size="sm" name="format" value="SHORT">Make Short</Button>
            <Button type="submit" size="sm" variant="ghost" name="format" value="LONG_FORM">Make Long</Button>
          </form>
        </div>
      ))}
    </div>
  );
}
