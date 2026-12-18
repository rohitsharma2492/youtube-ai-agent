"use server";

import { redirect } from "next/navigation";
import { requireOperator } from "@/lib/auth";
import { createProject } from "@/services/projects";

export async function makeFromTrendAction(form: FormData): Promise<void> {
  await requireOperator();
  const project = await createProject({
    channelId: String(form.get("channelId")),
    topic: `New original video on the subject of: ${String(form.get("topic")).slice(0, 400)}`,
    format: form.get("format") === "LONG_FORM" ? "LONG_FORM" : "SHORT",
  });
  redirect(`/projects/${project.id}`);
}
