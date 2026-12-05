import { useI18n as useInterfaceLanguage } from "@/i18n";
import type { ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
export function Modal({ title, onClose, children, variant }: { title: string; onClose: () => void; children: ReactNode; variant?: "default" | "guild" }) {
  const {t:uiT}=useInterfaceLanguage();
  if (variant === "guild") return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="gd-modal-backdrop" />
        <div className="gd-modal-position">
          <Dialog.Content className="gd-modal-card" aria-describedby={undefined}>
            <div className="gd-modal-head">
              <Dialog.Title className="gd-modal-title">{title}</Dialog.Title>
              <Dialog.Close className="gd-modal-close" aria-label={uiT("pf.close")}>×</Dialog.Close>
            </div>
            {children}
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-panel-strong/75 p-4 font-ui text-wood-dark" onClick={onClose}>
      <div className="reference-panel animate-fade-up max-h-[88dvh] w-full max-w-2xl overflow-y-auto p-[1.5%]" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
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
export function GoldBtn({ children, onClick, disabled, variant }: { children: ReactNode; onClick?: () => void; disabled?: boolean; variant?: "default" | "guild" }) {
  return <button disabled={disabled} onClick={onClick} className={variant === "guild" ? "gd-action gd-action-primary" : "reference-button-green shrink-0 rounded-lg px-3 py-1.5 font-display text-xs font-black uppercase active:scale-95 disabled:opacity-40"}>{children}</button>;
}
