"use server";

import { toActionResult, type ActionResult } from "@/lib/action";
import { requireOperator } from "@/lib/auth";
import { setYouTubeThumbnail } from "@/services/thumbnail";

export async function setThumbnailAction(projectId: string, dataUrl: string): Promise<ActionResult> {
  await requireOperator();
  return toActionResult(async () => {
    await setYouTubeThumbnail(projectId, dataUrl);
    return null;
  });
}
