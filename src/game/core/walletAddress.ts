import { Address } from "@ton/core";

export type TonAddressResult =
  | { ok: true; address: string; raw: string; bounceable: boolean }
  | { ok: false; reason: "INVALID_FORMAT" | "TESTNET_ADDRESS" | "UNSUPPORTED_WORKCHAIN" | "INVALID_CHECKSUM" };

/** Accepts checksummed UQ/EQ Mainnet addresses and raw workchain-0 addresses; always pays to UQ. */
export function normalizeTonAddress(input: string): TonAddressResult {
  const value = input.trim();
  if (!value || /^0x/i.test(value) || /[^A-Za-z0-9_:\-]/.test(value)) return { ok: false, reason: "INVALID_FORMAT" };
  if (/^[k0]Q/.test(value)) return { ok: false, reason: "TESTNET_ADDRESS" };
  try {
    let address: Address;
    let bounceable = false;
    if (/^0:[0-9a-fA-F]{64}$/.test(value)) {
      address = Address.parse(value);
    } else {
      if (!/^[UE]Q/.test(value) || value.length !== 48) return { ok: false, reason: "INVALID_FORMAT" };
      const friendly = Address.parseFriendly(value);
      if (friendly.isTestOnly) return { ok: false, reason: "TESTNET_ADDRESS" };
      address = friendly.address;
      bounceable = friendly.isBounceable;
    }
    if (address.workChain !== 0) return { ok: false, reason: "UNSUPPORTED_WORKCHAIN" };
    return { ok: true, address: address.toString({ bounceable: false, testOnly: false }), raw: address.toRawString(), bounceable };
  } catch {
    return { ok: false, reason: "INVALID_CHECKSUM" };
  }
}
