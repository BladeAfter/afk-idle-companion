import { useI18n } from "@/i18n";
import type { VipLedgerRow } from "@/lib/vip.functions";
import type { VipAdminOverview } from "@/lib/vip-admin.functions";

export function VipGuideModal({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  return (
    <div className="vip-modal" role="dialog" aria-modal="true" aria-label={t("vip.guide_title")} onClick={onClose}>
      <div className="vip-modal-card" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>{t("vip.guide_title")}</h2>
          <button type="button" onClick={onClose} aria-label={t("pf.close")}>×</button>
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
          <button type="button" onClick={onClose} aria-label={t("pf.close")}>×</button>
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

export function VipAdminModal({
  overview,
  loading,
  onClose,
}: {
  overview: VipAdminOverview | null;
  loading: boolean;
  onClose: () => void;
}) {
  const { t, n } = useI18n();
  return (
    <div className="vip-modal" role="dialog" aria-modal="true" aria-label={t("vip.admin_title")} onClick={onClose}>
      <div className="vip-modal-card" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>{t("vip.admin_title")}</h2>
          <button type="button" onClick={onClose} aria-label={t("pf.close")}>×</button>
        </header>
        <div className="vip-modal-body">
          {loading || !overview ? (
            <p className="vip-muted">{t("vip.loading")}</p>
          ) : (
            <>
              <div className="vip-admin-kpis">
                <div><small>{t("vip.admin_players")}</small><b>{n(overview.totalPlayers)}</b></div>
                <div><small>{t("vip.admin_spent")}</small><b>{n(overview.totalDiamondsConsumed)}</b></div>
              </div>
              <div className="vip-admin-dist">
                {overview.distribution.filter((d) => d.count > 0 || d.level <= 3).map((d) => (
                  <span key={d.level}>VIP {d.level}: <b>{d.count}</b></span>
                ))}
              </div>
              <p className="vip-muted">{t("vip.admin_sources")}: {overview.eligibleSources.join(", ")}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}