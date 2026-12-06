import { useI18n } from "@/i18n";
import type { VipLedgerRow } from "@/lib/vip.functions";
import { Button } from "@/components/ui/button";

export function VipGuideModal({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  return (
    <div className="vip-modal" role="dialog" aria-modal="true" aria-label={t("vip.guide_title")} onClick={onClose}>
      <div className="vip-modal-card" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>{t("vip.guide_title")}</h2>
          <Button variant="ghost" type="button" onClick={onClose} aria-label={t("pf.close")}>×</Button>
        </header>
        <div className="vip-modal-body">
          <p>{t("vip.guide_1")}</p>
          <p>{t("vip.guide_2")}</p>
          <p>{t("vip.guide_3")}</p>
          <p>{t("vip.guide_4")}</p>
        </div>
      </div>
    </div>
  );
}

export function VipHistoryModal({
  entries,
  loading,
  onClose,
}: {
  entries: VipLedgerRow[];
  loading: boolean;
  onClose: () => void;
}) {
  const { t, n, locale } = useI18n();
  return (
    <div className="vip-modal" role="dialog" aria-modal="true" aria-label={t("vip.history_title")} onClick={onClose}>
      <div className="vip-modal-card" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>{t("vip.history_title")}</h2>
          <Button variant="ghost" type="button" onClick={onClose} aria-label={t("pf.close")}>×</Button>
        </header>
        <div className="vip-modal-body">
          {loading ? (
            <p className="vip-muted">{t("vip.loading")}</p>
          ) : entries.length === 0 ? (
            <p className="vip-muted">{t("vip.history_empty")}</p>
          ) : (
            <div className="vip-ledger-list">
              {entries.map((row) => (
                <article key={row.id} className="vip-ledger-row">
                  <div>
                    <b>{t(`vip.source.${row.source}`) || row.source}</b>
                    <small>{new Date(row.createdAt).toLocaleString(locale)}</small>
                  </div>
                  <span className={row.vipExpDelta >= 0 ? "is-pos" : "is-neg"}>
                    {row.vipExpDelta >= 0 ? "+" : ""}{n(row.vipExpDelta)} EXP
                  </span>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

