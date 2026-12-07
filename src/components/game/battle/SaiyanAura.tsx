import { useEffect, useRef } from "react";
import { useGraphics } from "@/lib/graphics";
const cache = new Map<string, HTMLImageElement>();
/** Eight authored flame frames, not procedural outlines. Feet remain anchored. */
export function SaiyanAura({ form, grounded = false }: { form: string; grounded?: boolean }) {
  const { caps } = useGraphics();
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!caps.saiyanAura) return;
    const node = canvas.current,
      ctx = node?.getContext("2d");
    if (!node || !ctx) return;
    const src = `/combat/assets/dragon-ball/vfx/aura-${form}.png`;
    let im = cache.get(src);
    if (!im) {
      im = new Image();
      im.src = src;
      cache.set(src, im);
    }
    let frame = 0,
      last = 0,
      disposed = false;
    const draw = (time: number) => {
      if (disposed) return;
      frame = requestAnimationFrame(draw);
      if (time - last < 62.5 || document.hidden || !im?.complete || !im.naturalWidth) return;
      last = time;
      node.width = 384;
      node.height = 384;
      ctx.clearRect(0, 0, 384, 384);
      const f = Math.floor(time / 62.5) % 8,
        w = im.naturalWidth / 4,
        h = im.naturalHeight / 2;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(im, (f % 4) * w, Math.floor(f / 4) * h, w, h, 0, 0, 384, 384);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
    };
  }, [form, caps.saiyanAura]);
  if (!caps.saiyanAura) return null;
  return (
    <canvas
      ref={canvas}
      aria-hidden
      style={{
        position: "absolute",
        width: "158%",
        height: "158%",
        left: "-29%",
        bottom: grounded ? "-11.4%" : "-8%",
        pointerEvents: "none",
      }}
    />
  );
}
