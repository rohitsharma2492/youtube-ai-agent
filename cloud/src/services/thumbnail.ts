import { PipelineError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { getChannelAccessToken } from "./youtube";

/** Set a JPEG as the custom thumbnail of a published video (channel must be phone verified). */
export async function setYouTubeThumbnail(projectId: string, dataUrl: string): Promise<void> {
  const base64 = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl)?.[1];
  if (!base64) throw new PipelineError("CONFLICT", "Make a thumbnail preview first.");
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length > 900_000) throw new PipelineError("CONFLICT", "Thumbnail is too large; use a simpler image.");

  const project = await prisma.videoProject.findUnique({ where: { id: projectId }, include: { channel: true } });
  if (!project?.youtubeVideoId) throw new PipelineError("CONFLICT", "Publish the video before setting its thumbnail.");
  const token = await getChannelAccessToken(project.channel);
  const res = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(project.youtubeVideoId)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/jpeg" },
    body: new Uint8Array(bytes),
    signal: AbortSignal.timeout(60_000),
  });
  if (res.status === 403) throw new PipelineError("PROVIDER", "YouTube refused: verify your channel's phone number at youtube.com/verify.");
  if (!res.ok) throw new PipelineError("PROVIDER", `YouTube thumbnail upload failed (${res.status}).`);
}
