import { afterEach, describe, expect, it } from "vitest";
import { clearLegacyTonStorage, rememberWalletAccount, rememberedWalletAccount, tonStorageForAccount, walletAccountFingerprint } from "./tonStorage";

afterEach(() => { localStorage.clear(); sessionStorage.clear(); });

describe("Telegram-scoped TON Connect storage", () => {
  it("does not expose account A's cached session to account B and restores A on return", async () => {
    const a = await walletAccountFingerprint("account-A");
    const b = await walletAccountFingerprint("account-B");
    expect(a).not.toBe(b);
    const aStorage = tonStorageForAccount(a);
    const bStorage = tonStorageForAccount(b);
    await aStorage.setItem("ton-connect-storage_bridge-connection", "wallet-A");
    expect(await bStorage.getItem("ton-connect-storage_bridge-connection")).toBeNull();
    await bStorage.setItem("ton-connect-storage_bridge-connection", "wallet-B");
    expect(await aStorage.getItem("ton-connect-storage_bridge-connection")).toBe("wallet-A");
    expect(await bStorage.getItem("ton-connect-storage_bridge-connection")).toBe("wallet-B");
  });

  it("removes only legacy unscoped sessions and remembers the latest account", async () => {
    localStorage.setItem("ton-connect-storage_bridge-connection", "stale-shared-session");
    await tonStorageForAccount("account-A").setItem("ton-connect-storage_bridge-connection", "isolated");
    clearLegacyTonStorage();
    expect(localStorage.getItem("ton-connect-storage_bridge-connection")).toBeNull();
    expect(await tonStorageForAccount("account-A").getItem("ton-connect-storage_bridge-connection")).toBe("isolated");
    rememberWalletAccount("account-B");
    expect(rememberedWalletAccount()).toBe("account-B");
  });
});
