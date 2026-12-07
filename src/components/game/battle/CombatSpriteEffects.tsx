import { useEffect, useRef } from "react";
import { actorGeometry, effectSize, palm, torso } from "./combatGeometry";
import { toElement } from "@/game/core/elements";
import { getGraphicsCapabilities } from "@/lib/graphics";
export type CombatSpriteFx = {
  id: number;
  kind: "burst" | "slash" | "bolt";
  x: number;
  y: number;
  color: string;
  big?: boolean;
  img?: string;
  tx?: number;
  ty?: number;
  element?: string;
  signature?: string | undefined;
  casterId?: string;
  targetId?: string;
  travelMs?: number;
};
const signatures = ["bc-asta", "bc-yuno", "bc-noelle", "bc-yami", "bc-magna", "bc-luck"];
const rows = { dark: 3, nature: 1, ice: 2, light: 5, fire: 4, lightning: 5 };
/** One shared canvas; every offensive effect samples authored bitmap frames. */
export function CombatSpriteEffects({
  effects,
  speed = 1,
  paused = false,
}: {
  effects: CombatSpriteFx[];
  speed?: number;
  paused?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    latest = useRef({ effects, speed, paused });
  latest.current = { effects, speed, paused };
  useEffect(() => {
    const node = canvas.current,
      ctx = node?.getContext("2d");
    if (!node || !ctx) return;
    const atlas = new Image();
    atlas.src = "/combat/assets/combat/elements-atlas.png";
    const families = new Image();
    families.src = "/combat/assets/combat/skill-families.png";
    const clover = new Image();
    clover.src = "/combat/assets/black-clover/vfx/signature-spells.png";
    let frame = 0,
      last = 0,
      disposed = false;
    const ages = new Map<number, number>();
    const draw = (now: number) => {
      if (disposed) return;
      frame = requestAnimationFrame(draw);
      if (document.hidden) return;
      const caps = getGraphicsCapabilities();
      if (now - last < Math.max(1000 / 30, caps.frameIntervalMs)) return;
      const delta = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const rect = node.getBoundingClientRect(),
        w = Math.max(1, Math.round(rect.width)),
        h = Math.max(1, Math.round(rect.height));
      if (node.width !== w || node.height !== h) {
        node.width = w;
        node.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      if (!atlas.complete || !atlas.naturalWidth) return;
      const { effects, speed, paused } = latest.current,
        live = new Set(effects.map((f) => f.id));
      for (const id of ages.keys()) if (!live.has(id)) ages.delete(id);
      for (const f of effects) {
        const age = (ages.get(f.id) ?? 0) + (paused ? 0 : delta * speed);
        ages.set(f.id, age);
        const p = Math.min(1, age / 0.65);
        if (p >= 1) continue;
        const row = (f.element ?? "").toLowerCase().includes("anti")
            ? 0
            : rows[toElement(f.element ?? "Dark")],
          column = Math.min(3, Math.floor(p * 4));
        const field = node.parentElement!;
        const caster = f.casterId ? actorGeometry(field, f.casterId) : null;
        const target = f.targetId ? actorGeometry(field, f.targetId) : null;
        const direction =
          (target?.feet.x ?? ((f.tx ?? f.x) * w) / 100) >= (caster?.feet.x ?? (f.x * w) / 100)
            ? 1
            : -1;
        const from = caster ? palm(caster, direction) : { x: (f.x * w) / 100, y: (f.y * h) / 100 };
        const to = target
          ? torso(target)
          : { x: ((f.tx ?? f.x) * w) / 100, y: ((f.ty ?? f.y) * h) / 100 };
        let { x, y } = f.kind === "bolt" ? from : target ? to : from;
        const size = effectSize(
          (f.kind === "bolt" ? caster?.height : target?.height) ?? Math.min(w, h) * 0.12,
          { width: w, height: h },
          f.big,
        );
        if (f.kind === "bolt") {
          const t = Math.min(1, (age * 1000) / (f.travelMs ?? 295));
          x += (to.x - x) * t;
          y += (to.y - y) * t;
        }
        if (node.dataset["debug"] === "true")
          node.dataset["geometry"] = JSON.stringify({
            id: f.id,
            kind: f.kind,
            from,
            to,
            x,
            y,
            size,
            casterHeight: caster?.height,
            targetHeight: target?.height,
          });
        ctx.save();
        ctx.translate(x, y);
        if (f.kind === "bolt" && direction < 0) ctx.scale(-1, 1);
        ctx.globalAlpha = Math.min(1, (1 - p) * 3);
        const signatureRow = signatures.indexOf(f.signature ?? "");
        const authored =
          signatureRow >= 0 && clover.complete && clover.naturalWidth ? clover : atlas;
        const effectRow = authored === clover ? signatureRow : row;
        node.dataset["signature"] = authored === clover ? (f.signature ?? "generic") : "generic";
        const cellW = authored.naturalWidth / 4,
          cellH = authored.naturalHeight / 6;
        ctx.drawImage(
          authored,
          column * cellW,
          effectRow * cellH,
          cellW,
          cellH,
          -size / 2,
          -size / 2,
          size,
          size,
        );
        if (caps.combatSpriteFx === "full" && signatureRow < 0 && f.kind === "slash" && families.complete && families.naturalWidth) {
          const cw = families.naturalWidth / 4,
            ch = families.naturalHeight / 5;
          ctx.rotate(-0.4);
          ctx.drawImage(
            families,
            column * cw,
            ch,
            cw,
            ch,
            -size * 0.65,
            -size * 0.65,
            size * 1.3,
            size * 1.3,
          );
        }
        ctx.restore();
      }
    };
    frame = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <canvas
      ref={canvas}
      data-combat-sprite-effects
      aria-hidden
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 2000,
      }}
    />
  );
}
