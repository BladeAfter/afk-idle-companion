import type { IStorage } from "@tonconnect/sdk";

const ACCOUNT_KEY = "idle-multiverse:wallet-account";
const PREFIX = "idle-multiverse:ton-connect:";

export async function walletAccountFingerprint(initData: string) {
  if (!initData) return "preview";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(initData));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

/** TON session cache is only a device convenience; the verified server link is authoritative. */
export function tonStorageForAccount(account: string): IStorage {
  const prefix = `${PREFIX}${account}:`;
  return {
    getItem: async (key) => localStorage.getItem(prefix + key),
    setItem: async (key, value) => { localStorage.setItem(prefix + key, value); },
    removeItem: async (key) => { localStorage.removeItem(prefix + key); },
  };
}

export function clearLegacyTonStorage() {
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (key?.startsWith("ton-connect-storage_")) localStorage.removeItem(key);
  }
}

export const rememberedWalletAccount = () => sessionStorage.getItem(ACCOUNT_KEY);
export const rememberWalletAccount = (account: string) => sessionStorage.setItem(ACCOUNT_KEY, account);
