import type { ReactNode } from "react";
import { LandscapeStage } from "./LandscapeStage";

export function ScreenShell({ title, children, right, resources = true }: { title: string; children: ReactNode; right?: ReactNode; resources?: boolean }) {
  return (
    <LandscapeStage scene="forest" title={title} back resources={resources}>
      <div className="absolute right-[2%] top-[11%] z-30">{right}</div>
      <div className="reference-panel absolute bottom-[4%] left-[8%] right-[8%] top-[13%] overflow-y-auto p-[1.5%] text-wood-dark">
        {children}
      </div>
    </LandscapeStage>
  );
}
