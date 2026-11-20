import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Button with a tap ripple ring — shared tactile feedback for all game buttons. */
export function TapButton({ children, className, onClick, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode }) {
  const [rings, setRings] = useState<number[]>([]);
  return (
    <button
      {...rest}
      onClick={(e) => {
        const id = Date.now();
        setRings((r) => [...r, id]);
        setTimeout(() => setRings((r) => r.filter((x) => x !== id)), 500);
        onClick?.(e);
      }}
      className={cn("relative select-none transition-transform duration-150 active:scale-90", className)}
    >
      {children}
      {rings.map((id) => (
        <span key={id} className="animate-tap-ring pointer-events-none absolute inset-0 rounded-full border-2 border-gold-soft" />
      ))}
    </button>
  );
}
