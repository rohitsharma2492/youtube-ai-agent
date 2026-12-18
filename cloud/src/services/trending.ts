import { PipelineError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { getChannelAccessToken } from "./youtube";

/**
 * Most-viewed videos of the last 7 days for a search phrase.
 * Costs about 101 YouTube API quota units per lookup (search.list 100 + videos.list 1).
 */
export interface TrendingVideo {
  id: string;
  title: string;
  channel: string;
  views: number;
  viewsPerHour: number;
  tags: string[];
}

async function get<T>(path: string, params: Record<string, string>, token: string): Promise<T> {
  const res = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new PipelineError("PROVIDER", `YouTube ${path} failed (${res.status}).`);
  return (await res.json()) as T;
}

export async function findTrending(channelId: string, query: string): Promise<{ videos: TrendingVideo[]; keywords: string[] }> {
  const channel = await prisma.channel.findUnique({ where: { id: channelId } });
  if (!channel) throw new PipelineError("NOT_FOUND", "Channel not found.");
  const token = await getChannelAccessToken(channel);
  const q = (query.trim() || channel.niche).slice(0, 100);

  const found = await get<{ items?: { id: { videoId?: string } }[] }>(
    "search",
    {
      part: "id",
      type: "video",
      order: "viewCount",
      maxResults: "20",
      q,
      regionCode: "IN",
      relevanceLanguage: channel.language.slice(0, 2),
      publishedAfter: new Date(Date.now() - 7 * 86_400_000).toISOString(),
    },
    token,
  );
  const ids = (found.items ?? []).flatMap((i) => i.id.videoId ?? []);
  if (!ids.length) return { videos: [], keywords: [] };

  const details = await get<{
    items?: { id: string; snippet: { title: string; channelTitle: string; publishedAt: string; tags?: string[] }; statistics: { viewCount?: string } }[];
  }>("videos", { part: "snippet,statistics", id: ids.join(",") }, token);

  const videos = (details.items ?? [])
    .map((v) => {
      const views = Number(v.statistics.viewCount ?? 0);
      const hours = Math.max(1, (Date.now() - Date.parse(v.snippet.publishedAt)) / 3_600_000);
      return { id: v.id, title: v.snippet.title, channel: v.snippet.channelTitle, views, viewsPerHour: Math.round(views / hours), tags: v.snippet.tags ?? [] };
    })
    .sort((a, b) => b.viewsPerHour - a.viewsPerHour);

  const counts = new Map<string, number>();
  for (const v of videos) for (const t of new Set(v.tags.map((x) => x.toLowerCase()))) counts.set(t, (counts.get(t) ?? 0) + 1);
  const keywords = [...counts].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([t]) => t);
  return { videos, keywords };
}
