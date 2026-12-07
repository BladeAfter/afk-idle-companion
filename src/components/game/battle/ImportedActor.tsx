import { useEffect, useRef, useState } from "react";
import type { HeroDef } from "@/game/heroes";
import { SaiyanAura } from "./SaiyanAura";
import { GroundedArt } from "./GroundedArt";
import { spriteFootprint } from "./spriteFootprint";
import { useGraphics } from "@/lib/graphics";

type Bone = {
  name: string;
  parent: string;
  pivot: number[];
  secondary?: { period: number; lag: number; swing: number };
};
type Capsule = { bone: string; a: number[]; b: number[]; radius: number };
type Rig = {
  image_size: number[];
  bones: Bone[];
  face_rect: number[];
  rigid_capsules: Capsule[];
  limb_capsules: Capsule[];
  body_bands: number[];
  split_x: number;
};
const images = new Map<string, Promise<HTMLImageElement>>();
const rigs = new Map<string, Promise<Rig>>();
function image(src: string) {
  if (images.size > 24) images.delete(images.keys().next().value!);
  if (!images.has(src))
    images.set(
      src,
      new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = src;
      }),
    );
  return images.get(src)!;
}
function rig(src: string) {
  if (rigs.size > 32) rigs.delete(rigs.keys().next().value!);
  if (!rigs.has(src))
    rigs.set(
      src,
      fetch(src).then((r) => {
        if (!r.ok) throw Error(src);
        return r.json() as Promise<Rig>;
      }),
    );
  return rigs.get(src)!;
}
const vertex = `attribute vec2 p; attribute vec2 uv; varying vec2 v; void main(){v=uv;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}`;
const fragment = `precision mediump float; varying vec2 v; uniform sampler2D tex; void main(){vec4 c=texture2D(tex,v);if(c.a<0.06)discard;gl_FragColor=vec4(c.rgb*c.a,c.a);}`;

/** Original texture + independently articulated joints. One indexed draw, 30 Hz, no CSS bobbing. */
export function ImportedActor({
  hero,
  state = "idle",
  autoTransform = false,
  grounded = false,
}: {
  hero: HeroDef;
  state?: string;
  autoTransform?: boolean;
  grounded?: boolean;
}) {
  const { caps } = useGraphics();
  const [form, setForm] = useState(false);
  const [powering, setPowering] = useState(false);
  useEffect(() => {
    if (!autoTransform || (hero.sourceId !== 106 && hero.sourceId !== 107)) return;
    setPowering(true);
    const transform = setTimeout(() => setForm(true), 650);
    const finish = setTimeout(() => setPowering(false), 1100);
    return () => {
      clearTimeout(transform);
      clearTimeout(finish);
    };
  }, [hero.sourceId, autoTransform]);
  useEffect(() => {
    if (
      (hero.sourceId === 106 || hero.sourceId === 107) &&
      (state === "skill" || state === "ultimate")
    )
      setForm(true);
  }, [hero.sourceId, state]);
  const asset = form ? `/combat/units/form-${hero.sourceId}-ssj.png` : hero.battleAsset;
  const profileUrl = form ? `/combat/rigs/${hero.sourceId}-ssj.json` : hero.combatRig;
  const canvas = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  useEffect(() => {
    const node = canvas.current;
    const fallback = node?.previousElementSibling as HTMLElement | null;
    if (fallback) fallback.style.visibility = "visible";
    // In battle (grounded=true), up to 10 units render simultaneously. Opening 10 separate
    // WebGL contexts exceeds Android/Telegram WebView's 8-context limit, evicting older heroes
    // (turning them invisible inside their aura) and crashing Phaser's canvas to solid white.
    if (grounded || !caps.complexHeroAnim || !node || !asset || !profileUrl) return;
    let disposed = false,
      frame = 0;
    let release = () => {};
    Promise.all([image(asset), rig(profileUrl)])
      .then(([im, profile]) => {
        if (disposed) return;
        const gl = node.getContext("webgl", {
          alpha: true,
          premultipliedAlpha: true,
          antialias: false,
          preserveDrawingBuffer: false,
        });
        if (!gl) return;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        const shader = (type: number, code: string) => {
          const s = gl.createShader(type)!;
          gl.shaderSource(s, code);
          gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
            throw Error(gl.getShaderInfoLog(s) ?? "Shader");
          return s;
        };
        const vs = shader(gl.VERTEX_SHADER, vertex),
          fs = shader(gl.FRAGMENT_SHADER, fragment),
          program = gl.createProgram()!;
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);
        gl.useProgram(program);
        const tex = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        const w = profile.image_size[0]!,
          h = profile.image_size[1]!,
          n = 24;
        const bones = profile.bones,
          byName = new Map(bones.map((b, i) => [b.name, i]));
        const parent = bones.map((b) => byName.get(b.parent) ?? -1);
        const distance = (x: number, y: number, c: Capsule) => {
          const dx = c.b[0]! - c.a[0]!,
            dy = c.b[1]! - c.a[1]!,
            t = Math.max(
              0,
              Math.min(1, ((x - c.a[0]!) * dx + (y - c.a[1]!) * dy) / (dx * dx + dy * dy || 1)),
            );
          return Math.hypot(x - c.a[0]! - t * dx, y - c.a[1]! - t * dy);
        };
        const weights = (x: number, y: number): [number, number, number] => {
          const f = profile.face_rect;
          if (f && x >= f[0]! && x <= f[0]! + f[2]! && y >= f[1]! && y <= f[1]! + f[3]!)
            return [byName.get("Head")!, 0, 1];
          for (const c of profile.rigid_capsules ?? [])
            if (distance(x, y, c) < c.radius) return [byName.get(c.bone)!, 0, 1];
          for (const c of profile.limb_capsules ?? []) {
            const d = distance(x, y, c);
            if (d < c.radius) {
              const b = byName.get(c.bone)!;
              return [
                b,
                Math.max(0, parent[b]!),
                0.45 + 0.55 * Math.min(1, (c.radius - d) / (c.radius * 0.55)),
              ];
            }
          }
          const bands = profile.body_bands ?? [h * 0.4, h * 0.55, h * 0.62, h * 0.7];
          let name =
            y < bands[0]!
              ? "Head"
              : y < bands[1]!
                ? "Chest"
                : y < bands[2]!
                  ? "Spine"
                  : y < bands[3]!
                    ? "Pelvis"
                    : "";
          if (!name) {
            const s = x < profile.split_x ? "L" : "R";
            const calf = bones[byName.get("Calf" + s)!]!,
              foot = bones[byName.get("Foot" + s)!]!;
            name = y < calf.pivot[1]! ? "Thigh" + s : y < foot.pivot[1]! ? "Calf" + s : "Foot" + s;
          }
          return [byName.get(name) ?? 0, 0, 1];
        };
        const count = (n + 1) ** 2,
          positions = new Float32Array(count * 2),
          uv = new Float32Array(count * 2),
          binds: [number, number, number][] = [];
        for (let y = 0; y <= n; y++)
          for (let x = 0; x <= n; x++) {
            const i = y * (n + 1) + x;
            uv[i * 2] = x / n;
            uv[i * 2 + 1] = y / n;
            binds.push(weights((x * w) / n, (y * h) / n));
          }
        const indices: number[] = [];
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            const a = y * (n + 1) + x;
            indices.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
          }
        const pb = gl.createBuffer()!,
          ub = gl.createBuffer()!,
          ib = gl.createBuffer()!;
        const attr = (buffer: WebGLBuffer, name: string, data: Float32Array, usage: number) => {
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(gl.ARRAY_BUFFER, data, usage);
          const a = gl.getAttribLocation(program, name);
          gl.enableVertexAttribArray(a);
          gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        };
        attr(pb, "p", positions, gl.DYNAMIC_DRAW);
        attr(ub, "uv", uv, gl.STATIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
        const angles = new Float32Array(bones.length);
        const matrices = bones.map(() => [1, 0, 0, 1, 0, 0]);
        let last = 0,
          visible = true;
        const observer = new IntersectionObserver((e) => {
          visible = e[0]?.isIntersecting ?? true;
        });
        observer.observe(node);
        const draw = (now: number) => {
          if (disposed) return;
          frame = requestAnimationFrame(draw);
          if (!visible || document.hidden || now - last < 1000 / 30) return;
          const dt = Math.min(0.1, (now - last) / 1000);
          last = now;
          const t = now / 1000 + (hero.sourceId ?? 0) * 0.17,
            b = Math.sin((t * Math.PI * 2) / 3.8),
            s = stateRef.current;
          for (let i = 0; i < bones.length; i++) {
            const bone = bones[i]!,
              name = bone.name;
            let a = 0,
              dy = 0;
            if (name === "Head") a = Math.sin(t * 1.14) * 0.007;
            if (name === "Chest") {
              dy = -b * h * 0.003;
              a = b * 0.002;
            }
            if (name.includes("Arm") || name.startsWith("Hand"))
              a =
                b * 0.014 * (name.endsWith("L") ? 1 : -1) +
                (s === "attack" || s === "skill" ? 0.055 : 0);
            if (bone.secondary)
              a +=
                Math.sin((t * Math.PI * 2) / bone.secondary.period - bone.secondary.lag) *
                bone.secondary.swing;
            if (s === "hit") a *= 0.3;
            angles[i] = angles[i]! + (a - angles[i]!) * (1 - Math.exp(-dt * 13));
            a = angles[i]!;
            const pi = parent[i]!,
              p = pi >= 0 ? matrices[pi]! : [1, 0, 0, 1, 0, 0],
              pp = pi >= 0 ? bones[pi]!.pivot : [0, 0];
            const dx = bone.pivot[0]! - pp[0]!,
              dyLocal = bone.pivot[1]! - pp[1]! + dy,
              c = Math.cos(a),
              sn = Math.sin(a);
            matrices[i] = [
              p[0]! * c + p[2]! * sn,
              p[1]! * c + p[3]! * sn,
              -p[0]! * sn + p[2]! * c,
              -p[1]! * sn + p[3]! * c,
              p[4]! + p[0]! * dx + p[2]! * dyLocal,
              p[5]! + p[1]! * dx + p[3]! * dyLocal,
            ];
            // Feet keep their authored ground contact; accessory descendants inherit their joint.
            if (name.startsWith("Foot")) {
              matrices[i] = [1, 0, 0, 1, bone.pivot[0]!, bone.pivot[1]!];
            }
          }
          for (let i = 0; i < count; i++) {
            const x = uv[i * 2]! * w,
              y = uv[i * 2 + 1]! * h,
              [a, b, weight] = binds[i]!;
            const transform = (idx: number) => {
              const m = matrices[idx]!,
                p = bones[idx]!.pivot,
                dx = x - p[0]!,
                dy = y - p[1]!;
              return [m[0]! * dx + m[2]! * dy + m[4]!, m[1]! * dx + m[3]! * dy + m[5]!];
            };
            const pa = transform(a),
              pb = transform(b);
            positions[i * 2] = (pa[0]! * weight + pb[0]! * (1 - weight)) / w;
            positions[i * 2 + 1] = (pa[1]! * weight + pb[1]! * (1 - weight)) / h;
          }
          const size = Math.min(
            384,
            Math.max(128, Math.round(node.clientWidth * devicePixelRatio)),
          );
          if (node.width !== size) {
            node.width = size;
            node.height = size;
            gl.viewport(0, 0, size, size);
          }
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.bindBuffer(gl.ARRAY_BUFFER, pb);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
          gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
          const fallback = node.previousElementSibling as HTMLElement | null;
          if (fallback) fallback.style.visibility = "hidden";
          node.dataset["renderer"] = "webgl";
        };
        const onContextLost = (ev: Event) => {
          ev.preventDefault();
          if (fallback) fallback.style.visibility = "visible";
        };
        node.addEventListener("webglcontextlost", onContextLost);
        frame = requestAnimationFrame(draw);
        release = () => {
          observer.disconnect();
          node.removeEventListener("webglcontextlost", onContextLost);
          if (fallback) fallback.style.visibility = "visible";
          gl.deleteTexture(tex);
          gl.deleteBuffer(pb);
          gl.deleteBuffer(ub);
          gl.deleteBuffer(ib);
          gl.deleteProgram(program);
          gl.deleteShader(vs);
          gl.deleteShader(fs);
          if (!node.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
        };
      })
      .catch(() => {
        /* Original image remains visible if WebGL or profile loading fails. */
      });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      release();
    };
  }, [asset, profileUrl, hero.sourceId, grounded, caps.complexHeroAnim]);
  const art = (
    <span
      data-saiyan-form={form ? "ssj" : powering ? "charging" : "base"}
      style={{
        position: "relative",
        display: "block",
        aspectRatio: grounded
          ? `${spriteFootprint(asset).width}/${spriteFootprint(asset).height}`
          : "1",
        width: "100%",
      }}
    >
      {!grounded && (form || powering) && state !== "death" && <SaiyanAura form="ssj" />}
      <img
        key={asset ?? hero.portraitAsset}
        src={asset ?? hero.portraitAsset}
        alt=""
        aria-label={hero.name}
        onError={(e) => {
          // Missing transformation art falls back to the hero's own idle sprite, never a broken box.
          // Chain: transformation → idle battle sprite → card portrait → hidden (never the browser's broken box).
          const img = e.currentTarget;
          const chain = [hero.battleAsset, hero.portraitAsset].filter((u): u is string => !!u && !img.src.endsWith(u));
          const tried = Number(img.dataset["fallback"] ?? 0);
          const next = chain[tried];
          if (next) { img.dataset["fallback"] = String(tried + 1); img.src = next; }
          else if (!img.dataset["retried"] && hero.battleAsset) {
            // Flaky mobile networks: one delayed fresh retry before giving up.
            img.dataset["retried"] = "1";
            const retry = `${hero.battleAsset}?retry=1`;
            setTimeout(() => { if (img.isConnected) img.src = retry; }, 900);
          } else img.style.visibility = "hidden";
        }}
        style={{
          position: "absolute",
          inset: 0,
          height: "100%",
          width: "100%",
          objectFit: "contain",
        }}
      />
      {!grounded && (
        <canvas
          ref={canvas}
          aria-hidden
          style={{ position: "relative", display: "block", height: "100%", width: "100%" }}
        />
      )}
    </span>
  );
  return grounded ? (
    <GroundedArt
      asset={asset ?? hero.portraitAsset}
      aura={
        (form || powering) && state !== "death" ? <SaiyanAura form="ssj" grounded /> : undefined
      }
    >
      {art}
    </GroundedArt>
  ) : (
    art
  );
}
