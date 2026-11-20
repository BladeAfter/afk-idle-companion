import type { ReactNode } from "react";
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-panel-strong/70 p-3 font-ui text-ink sm:items-center" onClick={onClose}>
      <div className="game-frame animate-fade-up max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-2xl p-4" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-gold-gradient font-display text-lg font-bold uppercase tracking-wider">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="game-frame rounded-full px-2.5 py-1 font-display text-[10px] font-bold text-gold-soft">Fechar</button>
        </div>
        {children}
      </div>
    </div>
  );
}
export const Row = ({ children }: { children: ReactNode }) => <div className="mb-2 flex items-center gap-3 rounded-xl bg-panel px-3 py-2">{children}</div>;
export function GoldBtn({ children, onClick, disabled }: { children: ReactNode; onClick?: () => void; disabled?: boolean }) {
  return <button disabled={disabled} onClick={onClick} className="bg-gold-gradient shrink-0 rounded-lg px-3 py-1.5 font-display text-xs font-bold uppercase text-panel-strong active:scale-95 disabled:opacity-40">{children}</button>;
}
