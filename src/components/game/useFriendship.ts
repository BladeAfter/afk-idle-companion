import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { friendship, type FriendPlayer, type FriendshipResponse } from "@/lib/friendship.functions";
import { friendshipCost } from "@/game/core/friendship";
import { flushCloudEconomy, replaceGame, useGame, type GameState } from "@/game/core/store";
import { heroById, type HeroDef } from "@/game/heroes";
import { useI18n } from "@/i18n";

export type FriendshipModal = "friends" | "info" | null;

/** State and server calls for the friendship summon, hosted inside the regular summon stage. */
export function useFriendship({ enabled, skip }: { enabled: boolean; skip: boolean }) {
  const { t, locale } = useI18n();
  const g = useGame();
  const call = useServerFn(friendship);
  const [data, setData] = useState<FriendshipResponse | null>(null);
  const [searchData, setSearchData] = useState<FriendshipResponse | null>(null);
  const [modal, setModal] = useState<FriendshipModal>(null);
  const [tab, setTab] = useState<"friends" | "requests" | "search">("friends");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState("");
  const [casting, setCasting] = useState(false);
  const [heroes, setHeroes] = useState<HeroDef[] | null>(null);
  const pending = useRef<HeroDef[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestId = useRef<{ count: 1 | 10; id: string } | null>(null);

  const run = async (action: "list" | "search" | "request" | "accept" | "decline" | "cancel" | "remove" | "send" | "send_all" | "collect_all", target?: number) => {
    if (lock.current) return;
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) { setMessage(t("friend.telegram")); return; }
    lock.current = true; setBusy(true); setMessage("");
    try {
      const result = await call({ data: { initData, action, ...(target === undefined ? {} : { target }), ...(action === "search" ? { search } : {}) } });
      if (result.error) { setMessage(t(`friend.error.${result.error}`)); return; }
      if (action === "search") setSearchData(result); else setData(result);
      if (action !== "list" && action !== "search") setMessage(t("friend.done"));
    } catch { setMessage(t("friend.error.unavailable")); } finally { lock.current = false; setBusy(false); }
  };

  useEffect(() => {
    if (!enabled) return;
    void run("list");
    let day = new Date().toISOString().slice(0, 10);
    const renewal = setInterval(() => {
      const current = new Date().toISOString().slice(0, 10);
      if (current !== day && !lock.current) { day = current; void run("list"); }
    }, 1000);
    return () => { clearInterval(renewal); if (timer.current) clearTimeout(timer.current); };
  }, [enabled]);

  const reveal = (list: HeroDef[]) => { pending.current = null; setCasting(false); setHeroes(list); };
  const flushPending = () => { if (pending.current) { if (timer.current) clearTimeout(timer.current); reveal(pending.current); } };

  const summon = async (count: 1 | 10) => {
    if (lock.current || casting) return;
    const initData = window.Telegram?.WebApp?.initData;
    if (!initData) { setMessage(t("friend.telegram")); return; }
    if ((data?.hearts ?? 0) < friendshipCost(count)) { setMessage(t("friend.error.balance")); return; }
    lock.current = true; setBusy(true); setMessage("");
    if (!requestId.current || requestId.current.count !== count) requestId.current = { count, id: crypto.randomUUID() };
    try {
      await flushCloudEconomy();
      const result = await call({ data: { initData, action: "summon", count, requestId: requestId.current.id } });
      if (result.error) { setMessage(t(`friend.error.${result.error}`)); if (result.error !== "unavailable") requestId.current = null; return; }
      if (result.stateJson) replaceGame(JSON.parse(result.stateJson) as Partial<GameState>);
      setData((previous) => previous ? { ...previous, hearts: result.hearts } : result);
      requestId.current = null;
      const list = result.heroes.map(heroById).filter((hero): hero is HeroDef => !!hero);
      if (skip) reveal(list);
      else { pending.current = list; setCasting(true); timer.current = setTimeout(() => reveal(list), 1400); }
    } catch { setMessage(t("friend.error.unavailable")); } finally { lock.current = false; setBusy(false); }
  };

  return {
    g, t, locale, data, searchData, modal, setModal, tab, setTab, search, setSearch,
    busy, casting, message, setMessage, heroes, setHeroes, run, summon, flushPending,
  };
}

export type FriendshipState = ReturnType<typeof useFriendship>;
export type { FriendPlayer };
