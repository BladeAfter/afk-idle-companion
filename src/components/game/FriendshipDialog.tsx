import * as Dialog from "@radix-ui/react-dialog";
import { Check, History, LoaderCircle, Search, Send, UserMinus, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FRIEND_LIMIT, FRIEND_ODDS } from "@/game/core/friendship";
import { compact } from "@/lib/format";
import type { FriendPlayer } from "@/lib/friendship.functions";
import heartAsset from "@/assets/summon/friend-heart.png.asset.json";
import type { FriendshipState } from "./useFriendship";
import { PlayerAvatar } from "./PlayerAvatar";
import { VipBadge } from "./VipBadge";

/** Friends, requests, search, odds and history panel for the friendship summon. */
export function FriendshipDialog({ f }: { f: FriendshipState }) {
  const { t, locale, data, searchData, modal, setModal, tab, setTab, search, setSearch, busy, run } = f;
  const player = (row: FriendPlayer, kind: "friend" | "incoming" | "outgoing" | "search") => (
    <article className="friend-player" key={row.id}>
      <PlayerAvatar heroId={row.avatarHero} src={row.avatar} name={row.name} framed className="friend-player-avatar" />
      <div>
        <b className="inline-flex items-center gap-1">{row.name}<VipBadge level={row.vip} /></b>
        <small>ID {row.id} · {t("temple.lv")}{row.level} · {t("friend.power", { n: compact(row.power) })}</small>
        <small>{t("friend.active", { date: new Date(row.lastActive).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" }) })}</small>
      </div>
      <div className="friend-player-actions">
        {kind === "friend" ? <>
          <Button size="icon" variant="ghost" disabled={busy || row.sent} title={t("friend.send")} aria-label={t("friend.send")} onClick={() => void run("send", row.id)}>{row.sent ? <Check /> : <img src={heartAsset.url} alt="" className="friend-inline-heart" />}</Button>
          <Button size="icon" variant="ghost" disabled={busy} title={t("friend.remove")} aria-label={t("friend.remove")} onClick={() => { if (window.confirm(t("friend.remove_confirm", { name: row.name }))) void run("remove", row.id); }}><UserMinus /></Button>
        </> : kind === "incoming" ? <>
          <Button size="icon" variant="ghost" disabled={busy} title={t("friend.accept")} aria-label={t("friend.accept")} onClick={() => void run("accept", row.id)}><Check /></Button>
          <Button size="icon" variant="ghost" disabled={busy} title={t("friend.decline")} aria-label={t("friend.decline")} onClick={() => void run("decline", row.id)}><X /></Button>
        </> : kind === "outgoing" ? (
          <Button size="icon" variant="ghost" disabled={busy} title={t("friend.cancel")} aria-label={t("friend.cancel")} onClick={() => void run("cancel", row.id)}><X /></Button>
        ) : (
          <Button size="icon" variant="ghost" disabled={busy} title={t("friend.add")} aria-label={t("friend.add")} onClick={() => void run("request", row.id)}><UserPlus /></Button>
        )}
      </div>
    </article>
  );

  return (
    <Dialog.Root open={modal !== null} onOpenChange={(open) => { if (!open) setModal(null); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="friend-overlay" />
        <Dialog.Content className="friend-dialog" aria-describedby={undefined}>
          <header>
            <Dialog.Title>{t(modal === "friends" ? "friend.friends" : "friend.info")}</Dialog.Title>
            <Dialog.Close asChild><Button size="icon" variant="ghost" aria-label={t("pf.close")}><X /></Button></Dialog.Close>
          </header>
          {modal === "info" ? (
            <div className="friend-info">
              <h3>{t("friend.odds")}</h3>
              {FRIEND_ODDS.map((entry) => <p key={entry.rarity}><b>{entry.rarity.toUpperCase()}</b><strong>{entry.chance}%</strong></p>)}
              <p>{t("friend.rules")}</p>
              <h3><History />{t("friend.history")}</h3>
              {data?.history.map((row, index) => <p key={index}><span>{row.count} × · {row.cost.toLocaleString(locale)} <img src={heartAsset.url} alt="" className="friend-inline-heart" /></span><time>{new Date(row.at).toLocaleDateString(locale)}</time></p>)}
            </div>
          ) : <>
            <nav className="friend-tabs">
              {(["friends", "requests", "search"] as const).map((value) => (
                <Button variant="ghost" key={value} aria-pressed={tab === value} onClick={() => { setTab(value); if (value !== "search") void run("list"); }}>
                  {t(`friend.${value}`)}{value === "friends" ? ` ${data?.players.length ?? 0}/${FRIEND_LIMIT}` : value === "requests" ? ` ${data?.incoming.length ?? 0}` : ""}
                </Button>
              ))}
            </nav>
            {tab === "search" && (
              <form className="friend-search" onSubmit={(event) => { event.preventDefault(); void run("search"); }}>
                <input value={search} maxLength={64} onChange={(event) => setSearch(event.target.value)} aria-label={t("friend.search_placeholder")} placeholder={t("friend.search_placeholder")} />
                <Button size="icon" type="submit" disabled={busy} aria-label={t("friend.search")}><Search /></Button>
              </form>
            )}
            <div className="friend-list">
              {busy && <LoaderCircle className="friend-spinner" />}
              {tab === "friends" ? data?.players.map((row) => player(row, "friend"))
                : tab === "requests" ? <>{data?.incoming.map((row) => player(row, "incoming"))}{data?.outgoing.map((row) => player(row, "outgoing"))}</>
                : searchData?.players.map((row) => player(row, "search"))}
              {!busy && (tab === "friends" ? !data?.players.length : tab === "requests" ? !data?.incoming.length && !data?.outgoing.length : searchData && !searchData.players.length) && <p>{t("friend.empty")}</p>}
            </div>
            <footer>
              <small>{t("friend.daily", { n: data?.collected ?? 0 })}</small>
              <div>
                <Button disabled={busy || !data?.players.some((row) => !row.sent)} onClick={() => void run("send_all")}><Send />{t("friend.send_all")}</Button>
                <Button disabled={busy || !data?.pending} onClick={() => void run("collect_all")}><img src={heartAsset.url} alt="" className="friend-inline-heart" />{t("friend.collect_all")} {data?.pending || ""}</Button>
              </div>
              <p role="status">{f.message}</p>
            </footer>
          </>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Compact premium heart balance card shown in the summon topbar while friendship mode is selected. */
export function FriendshipBalance({ f }: { f: FriendshipState }) {
  const { t, locale, data, busy, setModal, run } = f;
  return (
    <div className="summon-balance is-hearts" aria-label={t("friend.hearts")}>
      <img src={heartAsset.url} alt="" className="summon-balance-art is-heart" />
      <b dir="ltr">{(data?.hearts ?? 0).toLocaleString(locale)}</b>
      <span className="sr-only">{t("friend.hearts")}</span>
      <button type="button" className="summon-friends-btn" title={t("friend.friends")} aria-label={t("friend.friends")} disabled={busy} onClick={() => { setModal("friends"); void run("list"); }}>{t("friend.friends")}</button>
    </div>
  );
}
