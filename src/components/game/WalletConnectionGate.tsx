import { useEffect, useState } from "react";
import { TonConnect } from "@tonconnect/sdk";
import { TonConnectUIProvider } from "@tonconnect/ui-react";
import { getWalletSecurity } from "@/lib/wallet.functions";
import { NO_WALLET, type WalletSecurity } from "@/lib/walletSecurity";
import { clearLegacyTonStorage, rememberWalletAccount, rememberedWalletAccount, tonStorageForAccount, walletAccountFingerprint } from "@/lib/tonStorage";
import { currentTelegramSession, onTelegramSessionChange, syncTelegramSession, watchTelegramSession } from "@/lib/telegramSession";
import { TON_CONNECT_MANIFEST_URL } from "@/lib/ton";
import { useI18n } from "@/i18n";
import { WalletScreen } from "./WalletScreen";

type Ready = { account: string; security: WalletSecurity };

/** Verifies Telegram before constructing TON Connect; a different account reloads the singleton safely. */
export function WalletConnectionGate({ promo }: { promo?: string | undefined } = {}) {
  const { t } = useI18n();
  const [ready, setReady] = useState<Ready | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let reloading = false;
    const initialSession = currentTelegramSession();
    setReady(null); setFailed(false);
    const reloadForNewAccount = async () => {
      if (reloading) return;
      reloading = true;
      const account = await walletAccountFingerprint(currentTelegramSession());
      rememberWalletAccount(account);
      window.location.reload();
    };
    syncTelegramSession();
    const unsubscribe = onTelegramSessionChange(() => {
      if (currentTelegramSession() !== initialSession) void reloadForNewAccount();
    });
    const stop = watchTelegramSession();

    void (async () => {
      try {
        const account = await walletAccountFingerprint(initialSession);
        if (cancelled) return;
        const previous = rememberedWalletAccount();
        if (previous && previous !== account) {
          rememberWalletAccount(account);
          window.location.reload();
          return;
        }
        rememberWalletAccount(account);
        const security = initialSession ? await getWalletSecurity({ data: { initData: initialSession } }) : NO_WALLET;
        if (cancelled) return;
        clearLegacyTonStorage();
        setReady({ account, security });
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => { cancelled = true; unsubscribe(); stop(); };
  }, [attempt]);

  if (failed) return <div className="reference-viewport"><main className="reference-stage virtual-wallet"><section className="wallet-connect"><p className="wallet-error">{t("wallet.status_unavailable")}</p><button type="button" className="wallet-connect-button" onClick={() => setAttempt((value) => value + 1)}>{t("error.retry")}</button></section></main></div>;
  if (!ready) return <div className="reference-viewport"><main className="reference-stage virtual-wallet"><section className="wallet-connect"><p className="wallet-note">{t("wallet.connecting")}</p></section></main></div>;

  const connector = new TonConnect({ manifestUrl: TON_CONNECT_MANIFEST_URL, storage: tonStorageForAccount(ready.account) });
  return <TonConnectUIProvider connector={connector} restoreConnection={ready.security.status === "verified"}><WalletScreen initialSecurity={ready.security} promo={promo} /></TonConnectUIProvider>;
}
