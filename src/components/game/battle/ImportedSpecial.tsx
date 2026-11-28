import { useEffect, useRef } from "react";
export type ImportedCast = {
  id: number;
  special: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  duration: number;
};
/** Bitmap-only presentation adapter. Simulation remains the sole owner of damage/status. */
export function ImportedSpecial({ cast }: { cast: ImportedCast | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const node = canvas.current,
      ctx = node?.getContext("2d");
    if (!node || !ctx || !cast) return;
    let cancelled = false,
      frame = 0;
    const load = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = src;
      });
    Promise.all([
      load("/combat/assets/combat/elements-atlas.png"),
      load("/combat/assets/dragon-ball/vfx/genki-orb.png"),
      load("/combat/assets/dragon-ball/vfx/genki-impact.png"),
    ])
      .then(([atlas, orb, impact]) => {
        if (cancelled) return;
        const start = performance.now();
        const draw = (now: number) => {
          if (cancelled) return;
          const p = Math.min(1, (now - start) / cast.duration),
            rect = node.getBoundingClientRect(),
            w = Math.max(1, rect.width),
            h = Math.max(1, rect.height);
          if (node.width !== Math.round(w) || node.height !== Math.round(h)) {
            node.width = Math.round(w);
            node.height = Math.round(h);
          }
          ctx.clearRect(0, 0, w, h);
          const x = (cast.x * w) / 100,
            y = ((cast.y - 9) * h) / 100,
            tx = (cast.tx * w) / 100,
            ty = ((cast.ty - 9) * h) / 100,
            travel = Math.max(0, Math.min(1, (p - 0.22) / 0.38));
          const sprite = (
            im: HTMLImageElement,
            cols: number,
            rows: number,
            f: number,
            cx: number,
            cy: number,
            size: number,
            stretch = 1,
            rotation = 0,
          ) => {
            const cw = im.width / cols,
              ch = im.height / rows;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(rotation);
            ctx.globalAlpha = 1 - Math.max(0, (p - 0.82) / 0.18);
            ctx.drawImage(
              im,
              (f % cols) * cw,
              Math.floor(f / cols) * ch,
              cw,
              ch,
              (-size * stretch) / 2,
              -size / 2,
              size * stretch,
              size,
            );
            ctx.restore();
          };
          const special = cast.special,
            genki = special === "goku" && cast.id % 2 === 1,
            beam = [
              "goku",
              "vegeta",
              "gohan",
              "goten",
              "mestre-kame",
              "piccolo",
              "vegetto",
            ].includes(special);
          const row = ["magna", "vegeta"].includes(special)
            ? 0
            : ["yuno", "android-17", "bardock"].includes(special)
              ? 3
              : ["yami", "chaos", "majin-boo"].includes(special)
                ? 4
                : 2;
          if (genki) {
            const f = Math.floor(p * 24) % 8;
            const ox = x + (tx - x) * travel,
              oy = y - h * 0.25 + (ty - y + h * 0.25) * travel;
            sprite(orb, 4, 2, f, ox, oy, h * (0.09 + 0.18 * Math.min(1, p * 4)));
            if (p > 0.6)
              sprite(impact, 4, 2, Math.min(7, Math.floor((p - 0.6) * 20)), tx, ty, h * 0.47);
          } else if (beam && p > 0.22 && p < 0.74) {
            const length = Math.hypot(tx - x, ty - y);
            sprite(
              atlas,
              4,
              6,
              row * 4 + Math.min(3, Math.floor(p * 8)),
              (x + tx) / 2,
              (y + ty) / 2,
              h * 0.15,
              length / (h * 0.15),
              Math.atan2(ty - y, tx - x),
            );
          } else if (["android-18", "majin-boo", "gogeta"].includes(special)) {
            for (let i = 0; i < 6; i++) {
              const t = Math.max(0, Math.min(1, travel - i * 0.08));
              sprite(
                atlas,
                4,
                6,
                row * 4 + 1,
                x + (tx - x) * t,
                y + (ty - y) * t + Math.sin(t * Math.PI) * h * (i % 2 ? 0.1 : -0.1),
                h * 0.13,
              );
            }
          } else if (["trunks", "yamcha", "videl", "asta", "yami", "luck"].includes(special)) {
            if (p > 0.25)
              for (let i = 0; i < 3; i++)
                sprite(
                  atlas,
                  4,
                  6,
                  row * 4 + Math.min(3, Math.floor(p * 6)),
                  tx,
                  ty,
                  h * 0.26,
                  1,
                  (i - 1) * 0.7,
                );
          } else
            sprite(
              atlas,
              4,
              6,
              row * 4 + Math.min(3, Math.floor(p * 4)),
              x + (tx - x) * travel,
              y + (ty - y) * travel,
              h * (special === "tenshinhan" ? 0.35 : 0.22),
              special === "kuririn" ? 1.7 : 1,
            );
          if (p < 0.3) sprite(atlas, 4, 6, row * 4, x, y, h * (0.08 + p * 0.3));
          if (p > 0.65 && !genki)
            sprite(impact, 4, 2, Math.min(7, Math.floor((p - 0.65) * 23)), tx, ty, h * 0.32);
          if (p < 1) frame = requestAnimationFrame(draw);
          else ctx.clearRect(0, 0, w, h);
        };
        frame = requestAnimationFrame(draw);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, node.width, node.height);
    };
  }, [cast]);
  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="pointer-events-none absolute inset-0 z-[2000] h-full w-full"
    />
  );
}
