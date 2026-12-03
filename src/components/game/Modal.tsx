import { useI18n as useInterfaceLanguage } from "@/i18n";
import type { ReactNode } from "react";
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const {t:uiT}=useInterfaceLanguage();
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-panel-strong/75 p-4 font-ui text-wood-dark" onClick={onClose}>
      <div className="reference-panel animate-fade-up max-h-[88dvh] w-full max-w-2xl overflow-y-auto p-[1.5%]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between border-b border-gold-deep/40 pb-2">
          <h2 className="font-display text-xl font-black uppercase tracking-wider">{title}</h2>
          <button onClick={onClose} aria-label={uiT("pf.close")} className="reference-button rounded-full px-3 py-1 font-display text-xs font-black">{uiT("pf.close")}</button>
        </div>
        {children}
      </div>
    </div>
  );
}
export const Row = ({ children }: { children: ReactNode }) => <div className="mb-2 flex items-center gap-3 rounded-xl border border-gold-deep/25 bg-parchment-light/65 px-3 py-2">{children}</div>;
export function GoldBtn({ children, onClick, disabled }: { children: ReactNode; onClick?: () => void; disabled?: boolean }) {
  return <button disabled={disabled} onClick={onClick} className="reference-button-green shrink-0 rounded-lg px-3 py-1.5 font-display text-xs font-black uppercase active:scale-95 disabled:opacity-40">{children}</button>;
}
