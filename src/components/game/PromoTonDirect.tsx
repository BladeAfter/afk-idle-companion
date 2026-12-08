import { useEffect, useMemo, useRef, useState } from "react";
import { TonConnect } from "@tonconnect/sdk";
import { TonConnectUIProvider, useTonConnectUI } from "@tonconnect/ui-react";
import { replaceGame } from "@/game/core/store";
import { useI18n } from "@/i18n";
import { serverMessage } from "@/i18n/serverMessages";
import { confirmPromoTonOrder, createPromoTonOrder, createWalletProof, getWalletSecurity, linkTelegramWallet } from "@/lib/wallet.functions";
import { rememberWalletAccount, tonStorageForAccount, walletAccountFingerprint } from "@/lib/tonStorage";
import { currentTelegramSession } from "@/lib/telegramSession";
import { TON_CONNECT_MANIFEST_URL } from "@/lib/ton";
import type { WalletSecurity } from "@/lib/walletSecurity";

const initData = () => (typeof window === "undefined" ? "" : window.Telegram?.WebApp?.initData ?? "");
type Props = { packId: string; onNote: (s: string) => void; onBusy: (b: boolean) => void; onDone: () => void };

/** Pays a promo pack in TON straight from the pack dialog: opens TON Connect (linking with TON Proof if needed) and the server delivers after on-chain confirmation. */
export function PromoTonDirect(props: Props) {
  const { t } = useI18n();
  const [ready, setReady] = useState<{ account: string; security: WalletSecurity } | null>(null);
  useEffect(() => {
    let off = false;
    void (async () => {
      try {
        const session = currentTelegramSession();
        const account = await walletAccountFingerprint(session);
        rememberWalletAccount(account);
        const security = await getWalletSecurity({ data: { initData: session } });
        if (!off) setReady({ account, security });
      } catch { if (!off) { props.onBusy(false); props.onNote(t("promo.failed")); } }
    })();
    return () => { off = true; };
  }, []);
  const connector = useMemo(() => ready ? new TonConnect({ manifestUrl: TON_CONNECT_MANIFEST_URL, storage: tonStorageForAccount(ready.account) }) : null, [ready]);
  if (!ready || !connector) return null;
  return <TonConnectUIProvider connector={connector} restoreConnection={ready.security.status === "verified"} actionsConfiguration={{ twaReturnUrl: "https://t.me/IdleMultiversebot" }}><Runner {...props} /></TonConnectUIProvider>;
}

function Runner({ packId, onNote, onBusy, onDone }: Props) {
  const { t } = useI18n();
  const [ui] = useTonConnectUI();
  const started = useRef(false), linking = useRef(""), alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const fail = (e: unknown) => { onBusy(false); const m = e instanceof Error ? e.message : ""; onNote(m === "promo.sold_out" ? t("promo.sold_out") : m.startsWith("WALLET_") ? t(`wallet.${m.toLowerCase()}`) : m ? serverMessage(t, m) : t("promo.failed")); };

  const poll = async (orderId: string, tries = 0): Promise<void> => {
    if (!alive.current) return;
    try {
      const res = await confirmPromoTonOrder({ data: { initData: initData(), orderId } });
      if (res.stateJson) { replaceGame(JSON.parse(res.stateJson) as Record<string, unknown>); onNote(t("promo.done")); onBusy(false); onDone(); return; }
      if (res.status === "refund_needed") { onNote(t("promo.sold_out")); onBusy(false); return; }
    } catch { /* not on chain yet */ }
    if (tries < 40) setTimeout(() => void poll(orderId, tries + 1), 6000); else { onBusy(false); onNote(t("promo.ton_pending")); }
  };
  const pay = async (address: string) => {
    try {
      const o = await createPromoTonOrder({ data: { initData: initData(), packId, walletAddress: address } });
      await ui.sendTransaction({ validUntil: o.validUntil, network: "-239" as never, messages: [{ address: o.address, amount: o.amount, payload: o.payload }] });
      onNote(t("promo.ton_waiting"));
      void poll(o.orderId);
    } catch (e) { fail(e); }
  };
  const connect = async () => {
    await ui.disconnect().catch(() => {});
    const challenge = await createWalletProof({ data: { initData: initData(), domain: window.location.host } });
    ui.setConnectRequestParameters({ state: "ready", value: { tonProof: challenge.payload } });
    await ui.openModal();
  };

  useEffect(() => {
    const offStatus = ui.onStatusChange((wallet) => {
      const item = wallet?.connectItems?.tonProof;
      if (!wallet || !item || !("proof" in item) || linking.current === item.proof.payload) return;
      linking.current = item.proof.payload;
      const proof = { address: wallet.account.address, network: wallet.account.chain, ...(wallet.account.publicKey ? { publicKey: wallet.account.publicKey } : {}), proof: { ...item.proof, stateInit: wallet.account.walletStateInit } };
      void linkTelegramWallet({ data: { initData: initData(), requestId: crypto.randomUUID(), proof } }).then(() => pay(wallet.account.address)).catch(fail);
    });
    const offModal = ui.onModalStateChange((s) => { if (s.status === "closed" && s.closeReason === "action-cancelled" && !ui.account && !linking.current) { onBusy(false); onNote(t("promo.ton_connect_closed")); } });
    if (!started.current) {
      started.current = true;
      void ui.connectionRestored.then((restored) => {
        if (restored && ui.account) return pay(ui.account.address).catch(async () => connect());
        return connect();
      }).catch(fail);
    }
    return () => { offStatus(); offModal(); };
  }, [ui]);
  return null;
}
