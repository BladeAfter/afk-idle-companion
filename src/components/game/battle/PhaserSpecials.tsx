import { useEffect, useRef } from "react";
export type PhaserUnit = {
  id: string;
  asset: string;
  width: number;
  flip: boolean;
  form?: "goku" | "vegeta" | undefined;
};
export type PhaserCast = {
  id: number;
  special: string;
  variant?: string;
  casterId: string;
  targetId: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  duration: number;
};
type Runtime = {
  cast: (cast: PhaserCast) => Promise<unknown>;
  setPaused: (value: boolean) => void;
  cancel: () => void;
  destroy: () => void;
};
type Module = {
  createBattleRuntime: (
    parent: HTMLElement,
    units: PhaserUnit[],
    callbacks: { onError: (error: unknown) => void },
  ) => Promise<Runtime>;
};
let modulePromise: Promise<Module> | null = null;
function loadModule() {
  if (!modulePromise)
    modulePromise = new Promise<Module>((resolve, reject) => {
      const script = document.createElement("script");
      script.type = "module";
      script.src = "/combat/phaser/battle-runtime.mjs?v=portrait-anchors-4";
      script.onload = () =>
        resolve((window as unknown as { CloverDragonBallRuntime: Module }).CloverDragonBallRuntime);
      script.onerror = () => reject(new Error("Dragon Ball module failed to load"));
      document.head.append(script);
    });
  return modulePromise;
}
export function PhaserSpecials({
  units,
  cast,
  paused = false,
  onReady,
}: {
  units: PhaserUnit[];
  cast: PhaserCast | null;
  paused?: boolean;
  onReady: () => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    runtime = useRef<Runtime | null>(null),
    latest = useRef(cast);
  latest.current = cast;
  useEffect(() => {
    if (!host.current) return;
    let disposed = false;
    loadModule()
      .then((module) =>
        module.createBattleRuntime(host.current!, units, {
          onError: (error) => console.error(error),
        }),
      )
      .then((instance) => {
        if (disposed) {
          instance.destroy();
          return;
        }
        runtime.current = instance;
        onReady();
        if (latest.current) void instance.cast(latest.current);
      })
      .catch((error) => {
        console.error("Dragon Ball Phaser runtime", error);
        if (!disposed) onReady();
      });
    return () => {
      disposed = true;
      runtime.current?.destroy();
      runtime.current = null;
    };
  }, [units, onReady]);
  useEffect(() => {
    if (cast) void runtime.current?.cast(cast);
    else runtime.current?.cancel();
  }, [cast]);
  useEffect(() => {
    runtime.current?.setPaused(paused);
  }, [paused]);
  return (
    <div
      ref={host}
      data-phaser-specials
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 1900,
        pointerEvents: "none",
        overflow: "hidden",
      }}
    />
  );
}
