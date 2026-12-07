import { useEffect, useRef } from "react";
import world from "@/assets/fantasy-world.jpg";
import clouds from "@/assets/clouds.png";
import { useGraphics } from "@/lib/graphics";

/** Layered parallax scenery. Responds to pointer / device tilt subtly. */
export function FantasyBackground() {
  const { caps } = useGraphics();
  const bgRef = useRef<HTMLDivElement>(null);
  const cloudRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!caps.animatedBackgrounds) return;
    let raf = 0;
    let tx = 0, ty = 0, cx = 0, cy = 0;
    const set = (x: number, y: number) => { tx = x; ty = y; };
    const onMove = (e: PointerEvent) =>
      set(e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5);
    const onTilt = (e: DeviceOrientationEvent) =>
      set(Math.max(-1, Math.min(1, (e.gamma ?? 0) / 30)) * 0.5, Math.max(-1, Math.min(1, ((e.beta ?? 45) - 45) / 30)) * 0.5);
    const loop = () => {
      if (document.hidden) { raf = requestAnimationFrame(loop); return; }
      cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06;
      if (bgRef.current) bgRef.current.style.transform = `translate3d(${cx * -10}px, ${cy * -8}px, 0) scale(1.06)`;
      if (cloudRef.current) cloudRef.current.style.transform = `translate3d(${cx * -24}px, ${cy * -12}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("deviceorientation", onTilt);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("deviceorientation", onTilt);
    };
  }, [caps.animatedBackgrounds]);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div ref={bgRef} className="absolute inset-0 will-change-transform">
        <img src={world} alt="" width={864} height={1536} className="h-full w-full object-cover object-center" />
      </div>
      {caps.animatedBackgrounds && <div ref={cloudRef} className="pointer-events-none absolute inset-x-0 top-[6%] h-[30%] will-change-transform">
        <div className="animate-cloud-slow flex h-full w-[400%] opacity-60">
          {[0, 1, 2, 3].map((i) => (
            <img key={i} src={clouds} alt="" width={1536} height={640} className="h-full w-1/4 object-cover" />
          ))}
        </div>
      </div>}
      {caps.animatedBackgrounds && <div className="pointer-events-none absolute inset-x-0 top-[42%] h-[22%]">
        <div className="animate-cloud-fast flex h-full w-[400%] opacity-40">
          {[0, 1, 2, 3].map((i) => (
            <img key={i} src={clouds} alt="" width={1536} height={640} className="h-full w-1/4 -scale-x-100 object-cover" />
          ))}
        </div>
      </div>}
      {/* Cinematic grading vignette */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,transparent_45%,var(--panel-strong)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-panel-strong to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-panel-strong to-transparent" />
    </div>
  );
}
