import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import scene from "@/assets/home-scene.webp";

export function ScreenShell({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden bg-panel-strong font-ui text-ink">
      <img src={scene} alt="" aria-hidden className="fixed inset-0 h-full w-full scale-110 object-cover opacity-40 blur-md" />
      <div className="relative mx-auto flex min-h-[100dvh] max-w-3xl flex-col">
        <header className="game-frame sticky top-0 z-20 flex items-center gap-3 px-3 py-2 pt-safe">
          <Link to="/" className="game-frame rounded-full px-3 py-1 font-display text-xs font-bold text-gold-soft">← Home</Link>
          <h1 className="text-gold-gradient flex-1 font-display text-lg font-bold uppercase tracking-widest">{title}</h1>
          {right}
        </header>
        <div className="flex-1 p-3">{children}</div>
      </div>
    </div>
  );
}
