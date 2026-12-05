import { useState } from "react";
import { useI18n } from "@/i18n";
import { gearName } from "@/i18n/gameText";
import { serverMessage } from "@/i18n/serverMessages";
import {
  GUILD_DONATION_LIMIT, GUILD_DONATIONS, GUILD_NOTICE_LIMIT, GUILD_OFFERS, GUILD_SHOP_LIMIT,
  guildDailyUsage, guildDay,
} from "@/game/core/guildEconomy";
import { enqueueCloudEconomy, replaceGame, useGame } from "@/game/core/store";
import { RARITY } from "@/game/core/rarity";
import { gearArt, gearById } from "@/game/equipment/catalog";
import { saveGuildNotice, transactGuildEconomy } from "@/lib/guild.functions";
import { GameArt } from "./GameArt";
import { GuildSectionHeader, tgInitData, type GuildCtl } from "./GuildOnline";
import { Modal } from "./Modal";

export function GuildNoticeEditor({ guildId, value, ctl, onClose }: {
  guildId: string;
  value: string;
  ctl: GuildCtl;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [notice, setNotice] = useState(value);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    setBusy(true);
    const result = await ctl.run(() => saveGuildNotice({ data: { initData: tgInitData(), guildId, notice } }));
    setBusy(false);
    if (result) onClose();
  };
  return (
    <Modal variant="guild" title={t("guild.edit_notice")} onClose={() => !busy && onClose()}>
      <label className="gd-field">
        <span>{t("guild.notice")}</span>
        <textarea rows={4} maxLength={GUILD_NOTICE_LIMIT} value={notice} onChange={(e) => setNotice(e.target.value)} disabled={busy} />
      </label>
      <small className="gd-reset">{notice.length}/{GUILD_NOTICE_LIMIT}</small>
      {ctl.error && <p className="gd-inline-note is-error" role="alert">{ctl.error}</p>}
      <button type="button" className="gd-action gd-action-primary" onClick={() => void save()} disabled={busy || notice.trim() === value}>{t("guild.save_notice")}</button>
    </Modal>
  );
}

type Exchange = { id: string; title: string; coins: number; costLabel: string };
type PendingExchange = Exchange & { requestId: string };

export function GuildEconomyPanel({ kind, guildId, ctl, onBack }: {
  kind: "donation" | "purchase";
  guildId: string;
  ctl: GuildCtl;
  onBack: () => void;
}) {
  const { t, n, locale } = useI18n();
  const game = useGame();
  const economy = game.guildEconomy;
  const [selected, setSelected] = useState<PendingExchange | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const donation = kind === "donation";
  const action = t(donation ? "guild.donate" : "guild.buy");
  const title = t(donation ? "guild.donations" : "guild.shop");
  const day = guildDay();
  const statLabel = { attack: t("hd.attack"), defense: t("hd.defense"), speed: t("hd.speed"), maxHp: "HP" };
  const donationsLeft = Math.max(0, GUILD_DONATION_LIMIT - guildDailyUsage(economy, "donation", day));
  const coinsLabel = (count: number) => t("guild.coin_count", { n: n(count) });
  const choose = (item: Exchange) => {
    setError("");
    setSelected({ ...item, requestId: crypto.randomUUID() });
  };

  const confirm = async () => {
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    try {
      const initData = tgInitData();
      await enqueueCloudEconomy(async () => {
        const result = await transactGuildEconomy({
          data: { initData, guildId, kind, itemId: selected.id, requestId: selected.requestId },
        });
        replaceGame(JSON.parse(result.save));
      });
      setMessage(t(donation ? "guild.donation_done" : "guild.purchase_done", { item: selected.title, n: selected.coins }));
      setSelected(null);
      if (donation) void ctl.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? serverMessage(t, cause.message) : t("guild.operation_failed"));
    } finally {
      setBusy(false);
    }
  };

  const history = economy.history.slice().reverse().filter((item) => item.kind === kind).slice(0, 6);
  return (
    <section className="gd-sheet gd-subpage gd-economy-page">
      <GuildSectionHeader title={title} art={donation ? "diamond" : "chest"} onBack={onBack} />
      <div className="gd-economy-summary">
        <span><GameArt name="formation" /><b>{coinsLabel(economy.coins)}</b></span>
        {donation && <span>{t("guild.contribution", { n: economy.contribution[guildId] ?? 0 })}</span>}
      </div>
      {donation && <div className="gd-economy-summary">
        <span><GameArt name="gold" />{t("guild.gold_count", { n: game.gold })}</span>
        <span><GameArt name="diamond" />{t("summon.diamonds", { n: game.diamonds })}</span>
      </div>}
      <p className="gd-reset">{t("guild.daily_reset")}</p>
      {message && <p className="gd-inline-note is-success" role="status">{message}</p>}
      <div className="gd-economy-list">
        {donation ? (
          <>
            <p className="gd-list-title">{t("guild.donations_left", { n: donationsLeft, max: GUILD_DONATION_LIMIT })}</p>
            {GUILD_DONATIONS.map((item) => {
              const art = item.currency === "gold" ? "gold" : "diamond";
              const costLabel = t(item.currency === "gold" ? "guild.gold_count" : "summon.diamonds", { n: n(item.cost) });
              return (
                <article key={item.id} className="gd-exchange">
                  <span className="gd-exchange-art"><GameArt name={art} /></span>
                  <div>
                    <h3>{costLabel}</h3>
                    <p>{coinsLabel(item.coins)} · +{t("guild.contribution", { n: item.coins })}</p>
                  </div>
                  <button type="button" className="gd-action gd-action-primary" disabled={busy || !donationsLeft || game[item.currency] < item.cost}
                    onClick={() => choose({ id: item.id, title: costLabel, coins: item.coins, costLabel })}>{action}</button>
                </article>
              );
            })}
          </>
        ) : (
          GUILD_OFFERS.map((offer) => {
            const gear = gearById(offer.id);
            if (!gear) return null;
            const name = gearName(gear, t);
            const stock = Math.max(0, GUILD_SHOP_LIMIT - guildDailyUsage(economy, "purchase", day, offer.id));
            const costLabel = coinsLabel(offer.coins);
            return (
              <article key={offer.id} className="gd-exchange">
                <span className="gd-exchange-art" style={{ borderColor: RARITY[gear.rarity].color }}><img src={gearArt(gear)} alt="" /></span>
                <div>
                  <h3>{name}</h3>
                  <p><b style={{ color: RARITY[gear.rarity].color }}>{RARITY[gear.rarity].label}</b> · {statLabel[gear.stat]} +{n(gear.value)}</p>
                  <p>{t("guild.shop_stock", { n: stock, max: GUILD_SHOP_LIMIT })}</p>
                  <p>{costLabel}</p>
                </div>
                <button type="button" className="gd-action gd-action-primary" disabled={busy || !stock || economy.coins < offer.coins}
                  onClick={() => choose({ id: offer.id, title: name, coins: offer.coins, costLabel })}>{action}</button>
              </article>
            );
          })
        )}
        {history.length > 0 && (
          <section className="gd-economy-history">
            <h3>{t("guild.history")}</h3>
            {history.map((item) => {
              const gear = item.kind === "purchase" ? gearById(item.itemId) : undefined;
              return (
                <p key={item.requestId}>
                  <span>{gear ? gearName(gear, t) : t("guild.donate")} <time dateTime={item.at}>{new Date(item.at).toLocaleDateString(locale, { timeZone: "UTC" })}</time></span>
                  <b>{item.coins > 0 ? "+" : "−"}{coinsLabel(Math.abs(item.coins))}</b>
                </p>
              );
            })}
          </section>
        )}
      </div>
      {selected && (
        <Modal variant="guild" title={action} onClose={() => !busy && setSelected(null)}>
          <p>{donation
            ? t("guild.donation_confirm", { cost: selected.costLabel, reward: coinsLabel(selected.coins), n: selected.coins })
            : t("guild.purchase_confirm", { item: selected.title, cost: selected.costLabel })}</p>
          {error && <p className="gd-inline-note is-error" role="alert">{error}</p>}
          <button type="button" className="gd-action gd-action-primary" disabled={busy} onClick={() => void confirm()}>{busy ? t("guild.loading") : action}</button>
        </Modal>
      )}
    </section>
  );
}
