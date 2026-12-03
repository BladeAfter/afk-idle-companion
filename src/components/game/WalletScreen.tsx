import { Link } from "@tanstack/react-router";
import { useGame } from "@/game/core/store";
import {
  GOLD_REFERENCE_RATE,
  GEM_REFERENCE_RATE,
  isVirtualBalance,
  referenceValue,
} from "@/game/core/economyReference";
import { useI18n } from "@/i18n";
import { GameArt } from "./GameArt";
import "./wallet.css";

/** Read-only view of existing game balances. No connection, deposit, withdrawal or resource mutations. */
export function WalletScreen() {
  const game = useGame(),
    { t, n, locale } = useI18n();
  const reference = (amount: number, currency: "gold" | "gems") =>
    isVirtualBalance(amount)
      ? new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(
          referenceValue(amount, currency),
        )
      : "—";
  return (
    <div className="reference-viewport">
      <main className="reference-stage virtual-wallet" aria-label={t("nav.wallet")}>
        <header className="wallet-heading">
          <Link to="/" className="wallet-back" aria-label={t("common.back_home")}>
            ‹
          </Link>
          <h1>{t("nav.wallet")}</h1>
        </header>
        <div className="wallet-scroll">
          <img className="wallet-emblem" src="/menu/wallet.png" alt="" />
          <p className="wallet-intro">{t("wallet.virtual_resources")}</p>
          <section className="wallet-balance" data-currency="gold">
            <GameArt name="gold" className="wallet-resource-icon" />
            <h2>{t("wallet.gold_balance")}</h2>
            <strong data-wallet-gold>{n(game.gold)}</strong>
            <p>{t("wallet.reference", { n: reference(game.gold, "gold") })}</p>
            <small>
              {t("wallet.rate", { n: n(GOLD_REFERENCE_RATE), resource: t("temple.gold") })}
            </small>
          </section>
          <section className="wallet-balance is-gems" data-currency="gems">
            <GameArt name="diamond" className="wallet-resource-icon" />
            <h2>{t("wallet.gem_balance")}</h2>
            <strong data-wallet-gems>{n(game.diamonds)}</strong>
            <p>{t("wallet.reference", { n: reference(game.diamonds, "gems") })}</p>
            <small>
              {t("wallet.rate", { n: n(GEM_REFERENCE_RATE), resource: t("temple.diamonds") })}
            </small>
          </section>
          <p className="wallet-reference-note">{t("wallet.reference_only")}</p>
        </div>
      </main>
    </div>
  );
}
