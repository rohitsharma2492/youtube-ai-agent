"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setThumbnailAction } from "../thumbnail-actions";

/** Drawn in the browser so Hindi text is shaped with the device's own fonts. */
export function ThumbnailMaker({ projectId, title, imageUrl, published }: { projectId: string; title: string; imageUrl: string | null; published: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [text, setText] = useState(title.slice(0, 40));
  const [source, setSource] = useState(imageUrl);
  const [preview, setPreview] = useState("");
  const [pending, start] = useTransition();

  const draw = () => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !source) return toast.error("Choose an image first.");
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const scale = Math.max(1280 / img.width, 720 / img.height);
      ctx.drawImage(img, (1280 - img.width * scale) / 2, (720 - img.height * scale) / 2, img.width * scale, img.height * scale);
      const shade = ctx.createLinearGradient(0, 300, 0, 720);
      shade.addColorStop(0, "transparent");
      shade.addColorStop(1, "rgba(0,0,0,.85)");
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, 1280, 720);
      ctx.font = "bold 100px sans-serif";
      ctx.fillStyle = "#ffe11a";
      const lines: string[] = [""];
      for (const word of text.split(/\s+/)) {
        const next = `${lines[lines.length - 1]} ${word}`.trim();
        if (ctx.measureText(next).width > 1180 && lines[lines.length - 1]) lines.push(word);
        else lines[lines.length - 1] = next;
      }
      lines.slice(0, 3).reverse().forEach((line, i) => ctx.fillText(line, 50, 660 - i * 120, 1180));
      try {
        setPreview(canvas.current!.toDataURL("image/jpeg", 0.82));
      } catch {
        toast.error("This image can't be used. Upload it from your device instead.");
      }
    };
    img.onerror = () => toast.error("Could not load the image. Upload one from your device.");
    img.src = source;
  };

  const upload = () =>
    start(async () => {
      const result = await setThumbnailAction(projectId, preview);
      if (result.ok) toast.success("Thumbnail set on YouTube.");
      else toast.error(result.error);
    });

  return (
    <div className="glass grid gap-2 rounded-xl border p-4 text-sm">
      <h3 className="font-medium">Thumbnail</h3>
      <input value={text} onChange={(e) => { setText(e.target.value); setPreview(""); }} className="rounded-md border bg-background px-3 py-2" />
      <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setSource(URL.createObjectURL(f)); setPreview(""); } }} />
      <canvas ref={canvas} width={1280} height={720} className="w-full rounded-md border" />
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={draw}>Preview</Button>
        <Button type="button" size="sm" onClick={upload} disabled={!preview || !published || pending}>
          {pending ? "Uploading…" : "Approve & set on YouTube"}
        </Button>
        {preview ? <a href={preview} download="thumbnail.jpg" className="self-center underline">Download</a> : null}
      </div>
      {published ? null : <p className="text-muted-foreground">Publish the video first, then set the thumbnail.</p>}
    </div>
  );
}
